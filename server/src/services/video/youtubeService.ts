import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import ffmpegStatic from 'ffmpeg-static';
import { env } from '../../config/env.js';
import type { TranscriptSegment, TranscriptWord } from '../../types/models.js';

const FFMPEG_BIN = (ffmpegStatic as unknown as string) || '';
const FFMPEG_DIR = FFMPEG_BIN ? path.dirname(FFMPEG_BIN) : '';

function runPython(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(env.pythonPath, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    proc.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.slice(-600) || `python exited with code ${code}`));
    });
  });
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.pathname.startsWith('/shorts/')) {
      return parsed.pathname.split('/shorts/')[1]?.split('/')[0] || null;
    }
    return parsed.searchParams.get('v');
  } catch {
    return null;
  }
}

function buildWordsForSegment(text: string, start: number, end: number): TranscriptWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const totalDur = Math.max(0.3, end - start);
  const step = totalDur / tokens.length;
  return tokens.map((word, idx) => ({
    word,
    start: Number((start + idx * step).toFixed(2)),
    end: Number((start + (idx + 1) * step).toFixed(2)),
  }));
}

export async function fetchYouTubeTranscript(
  videoId: string,
  language: 'en' | 'hi'
): Promise<TranscriptSegment[]> {
  try {
    const pyScript = `
import json, sys
from youtube_transcript_api import YouTubeTranscriptApi
vid = sys.argv[1]
lang = sys.argv[2]
ytt = YouTubeTranscriptApi()
try:
    t = ytt.fetch(vid, languages=[lang, 'en'])
except Exception:
    t_list = ytt.list(vid)
    first = next(iter(t_list))
    t = first.fetch()
out = [{"text": s.text, "start": s.start, "duration": s.duration} for s in t]
print(json.dumps(out, ensure_ascii=False))
`;
    const { stdout } = await runPython(['-c', pyScript, videoId, language]);
    const raw = JSON.parse(stdout) as Array<{ text: string; start: number; duration: number }>;
    if (!Array.isArray(raw) || raw.length === 0) return [];

    // Group short YouTube caption lines into natural pause/sentence segments
    const segments: TranscriptSegment[] = [];
    let bufText: string[] = [];
    let bufStart = raw[0].start;
    let bufEnd = raw[0].start + raw[0].duration;

    for (let i = 0; i < raw.length; i++) {
      const item = raw[i];
      const clean = item.text.replace(/\s+/g, ' ').trim();
      if (!clean) continue;

      const gapFromPrev = bufText.length > 0 ? item.start - bufEnd : 0;
      if (bufText.length > 0 && gapFromPrev >= 0.55 && bufEnd - bufStart >= 2.0) {
        const joined = bufText.join(' ');
        segments.push({
          id: `seg-${segments.length + 1}`,
          start: Number(bufStart.toFixed(2)),
          end: Number(bufEnd.toFixed(2)),
          text: joined,
          words: buildWordsForSegment(joined, bufStart, bufEnd),
        });
        bufText = [];
      }

      if (bufText.length === 0) bufStart = item.start;
      bufText.push(clean);
      bufEnd = item.start + item.duration;

      const joined = bufText.join(' ');
      const endsSentence = /[.!?।]$/.test(clean);
      if ((endsSentence && bufEnd - bufStart >= 2.5) || bufEnd - bufStart >= 9.0) {
        segments.push({
          id: `seg-${segments.length + 1}`,
          start: Number(bufStart.toFixed(2)),
          end: Number(bufEnd.toFixed(2)),
          text: joined,
          words: buildWordsForSegment(joined, bufStart, bufEnd),
        });
        bufText = [];
      }
    }

    if (bufText.length > 0) {
      const joined = bufText.join(' ');
      segments.push({
        id: `seg-${segments.length + 1}`,
        start: Number(bufStart.toFixed(2)),
        end: Number(bufEnd.toFixed(2)),
        text: joined,
        words: buildWordsForSegment(joined, bufStart, bufEnd),
      });
    }

    return segments;
  } catch (err) {
    console.warn('[YouTube] Transcript fetch failed:', (err as Error).message);
    return [];
  }
}

function buildYtDlpBaseArgs(): string[] {
  return [
    '-m',
    'yt_dlp',
    '--no-update',
    '--no-playlist',
    '--js-runtimes',
    `node:${process.execPath}`,
    '--remote-components',
    'ejs:github',
  ];
}

export async function downloadYouTubeVideo(
  url: string,
  outPath: string
): Promise<{ title: string; filePath: string }> {
  let title = 'YouTube Video';
  try {
    const meta = await runPython([...buildYtDlpBaseArgs(), '--get-title', url]);
    if (meta.stdout.trim()) {
      title = meta.stdout.trim().split('\n')[0];
    }
  } catch {
    // ignore title lookup error
  }

  const downloadArgs = [
    ...buildYtDlpBaseArgs(),
    ...(FFMPEG_BIN && fs.existsSync(FFMPEG_BIN) ? ['--ffmpeg-location', FFMPEG_DIR] : []),
    '-f',
    'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[ext=mp4]/best',
    '--merge-output-format',
    'mp4',
    '-o',
    outPath,
    url,
  ];

  try {
    await runPython(downloadArgs);
  } catch (err) {
    // Fallback to alternative YouTube player clients if default client hits SABR/403 restrictions
    if (fs.existsSync(outPath)) {
      fs.unlinkSync(outPath);
    }
    try {
      await runPython([
        ...downloadArgs.slice(0, -1),
        '--extractor-args',
        'youtube:player_client=tv,android,mweb',
        url,
      ]);
    } catch {
      throw err;
    }
  }

  if (!fs.existsSync(outPath)) {
    throw new Error('yt-dlp did not produce an output MP4 file.');
  }

  return { title, filePath: outPath };
}
