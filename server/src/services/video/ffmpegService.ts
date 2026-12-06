import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import { v4 as uuid } from 'uuid';
import { env } from '../../config/env.js';
import type {
  AmbientConfig,
  AudioEffectsConfig,
  CaptionStyleConfig,
  MotionConfig,
  SplitConfig,
  StoryboardScene,
  TimelineTrackItem,
  TranscriptSegment,
  VideoEffectsConfig,
} from '../../types/models.js';

const FFMPEG_BIN = (ffmpegStatic as unknown as string) || 'ffmpeg';
const FFPROBE_BIN = ffprobeStatic?.path || 'ffprobe';

function runProcess(bin: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true });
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
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`${path.basename(bin)} exited with code ${code}: ${stderr.slice(-600)}`));
      }
    });
  });
}

export interface VideoProbeInfo {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export async function probeVideo(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await runProcess(FFPROBE_BIN, [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };

  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');

  return {
    duration: Number(parsed.format?.duration || 0),
    width: videoStream?.width || 1920,
    height: videoStream?.height || 1080,
    hasAudio: Boolean(audioStream),
  };
}

export async function extractAudio(videoPath: string, outPath: string): Promise<string | null> {
  const info = await probeVideo(videoPath);
  if (!info.hasAudio) {
    return null;
  }
  await runProcess(FFMPEG_BIN, [
    '-y',
    '-i',
    videoPath,
    '-vn',
    '-acodec',
    'pcm_s16le',
    '-ar',
    '16000',
    '-ac',
    '1',
    outPath,
  ]);
  return outPath;
}

export async function detectSilenceBoundaries(videoPath: string): Promise<number[]> {
  try {
    const info = await probeVideo(videoPath);
    if (!info.hasAudio) return [];

    const { stderr } = await runProcess(FFMPEG_BIN, [
      '-i',
      videoPath,
      '-af',
      'silencedetect=noise=-30dB:d=0.4',
      '-f',
      'null',
      '-',
    ]);

    const boundaries: number[] = [];
    const lines = stderr.split('\n');
    let lastStart: number | null = null;

    for (const line of lines) {
      const startMatch = line.match(/silence_start:\s*([\d.]+)/);
      if (startMatch) {
        lastStart = parseFloat(startMatch[1]);
      }
      const endMatch = line.match(/silence_end:\s*([\d.]+)/);
      if (endMatch) {
        const end = parseFloat(endMatch[1]);
        const mid = lastStart !== null ? Number(((lastStart + end) / 2).toFixed(2)) : end;
        boundaries.push(mid);
        lastStart = null;
      }
    }
    return boundaries;
  } catch {
    return [];
  }
}

export async function detectSceneBoundaries(videoPath: string): Promise<number[]> {
  try {
    const { stderr } = await runProcess(FFMPEG_BIN, [
      '-i',
      videoPath,
      '-vf',
      "select='gt(scene,0.35)',showinfo",
      '-f',
      'null',
      '-',
    ]);

    const scenes: number[] = [];
    const regex = /pts_time:([\d.]+)/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(stderr)) !== null) {
      scenes.push(Number(parseFloat(match[1]).toFixed(2)));
    }
    return scenes;
  } catch {
    return [];
  }
}

export async function generateThumbnail(
  videoPath: string,
  outPath: string,
  timestampSec = 1
): Promise<string> {
  await runProcess(FFMPEG_BIN, [
    '-y',
    '-ss',
    String(Math.max(0, timestampSec)),
    '-i',
    videoPath,
    '-vframes',
    '1',
    '-vf',
    'scale=480:-2',
    outPath,
  ]);
  return outPath;
}

export async function createSampleDemoVideo(outPath: string): Promise<string> {
  // Generates a real 45-second 1280x720 demo video with 3 distinct visual chapters + audio
  await runProcess(FFMPEG_BIN, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#131129:s=1280x720:d=15',
    '-f',
    'lavfi',
    '-i',
    'color=c=#0e2233:s=1280x720:d=15',
    '-f',
    'lavfi',
    '-i',
    'color=c=#24132e:s=1280x720:d=15',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=220:duration=45',
    '-filter_complex',
    '[0:v][1:v][2:v]concat=n=3:v=1:a=0,format=yuv420p[v];[3:a]volume=0.08[a]',
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-c:a',
    'aac',
    '-shortest',
    outPath,
  ]);
  return outPath;
}

function toSrtTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtFile(
  segments: TranscriptSegment[],
  clipStart: number,
  clipEnd: number,
  outPath: string
): boolean {
  const relevant = segments.filter((seg) => seg.end > clipStart && seg.start < clipEnd);
  if (relevant.length === 0) return false;

  const lines: string[] = [];
  relevant.forEach((seg, idx) => {
    const start = Math.max(0, seg.start - clipStart);
    const end = Math.max(start + 0.3, Math.min(clipEnd - clipStart, seg.end - clipStart));
    lines.push(`${idx + 1}`);
    lines.push(`${toSrtTime(start)} --> ${toSrtTime(end)}`);
    lines.push(seg.text.trim());
    lines.push('');
  });

  fs.writeFileSync(outPath, lines.join('\n'), 'utf-8');
  return true;
}

function toAssTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const cs = Math.floor((s % 1) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function hexToAssColor(hex: string | undefined, alpha = '00'): string {
  const clean = (hex || '#FFFFFF').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `&H${alpha}FFFFFF`;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H${alpha}${b}${g}${r}`.toUpperCase();
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}');
}

export function buildAssFile(params: {
  segments: TranscriptSegment[];
  clipStart: number;
  clipEnd: number;
  outPath: string;
  width: number;
  height: number;
  speed: number;
  style: CaptionStyleConfig;
}): boolean {
  const relevant = params.segments.filter(
    (seg) => seg.end > params.clipStart && seg.start < params.clipEnd
  );
  if (relevant.length === 0) return false;

  const st = params.style;
  const baseColor = hexToAssColor(st.color || '#FFFFFF', '00');
  const highlightColor = hexToAssColor(st.highlightColor || '#FACC15', '00');
  const hasBg = Boolean(st.bgColor && st.bgColor !== 'transparent');
  const fontSize = Math.max(22, Math.round((st.fontSize || 28) * (params.height / 820)));
  const yPct =
    st.yOffset ?? (st.position === 'top' ? 18 : st.position === 'center' ? 50 : 75);
  const align = st.align || 'center';
  const assAlign = align === 'left' ? 4 : align === 'right' ? 6 : 5;
  const xPos =
    align === 'left'
      ? Math.round(params.width * 0.08)
      : align === 'right'
        ? Math.round(params.width * 0.92)
        : Math.round(params.width * 0.5);
  const yPos = Math.round((yPct / 100) * params.height);

  const borderStyle = hasBg ? 3 : 1;
  const outlineWidth = hasBg ? 12 : st.textStroke === false ? 0 : 4;
  const shadowWidth = hasBg ? 0 : 2;
  const outlineColour = hasBg ? '&H66000000' : '&H00000000';
  const backColour = hasBg ? '&H66000000' : '&H00000000';

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${params.width}`,
    `PlayResY: ${params.height}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,Arial,${fontSize},${baseColor},${highlightColor},${outlineColour},${backColour},-1,0,0,0,100,100,0,0,${borderStyle},${outlineWidth},${shadowWidth},${assAlign},40,40,40,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events: string[] = [];
  const chunkLimit = st.wordsPerChunk ?? 4;
  const spd = Math.max(0.5, params.speed || 1);

  for (const seg of relevant) {
    const rawWords =
      seg.words && seg.words.length > 0
        ? seg.words
        : seg.text
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((w, idx, arr) => {
              const step = Math.max(0.15, (seg.end - seg.start) / Math.max(1, arr.length));
              return {
                word: w,
                start: seg.start + idx * step,
                end: seg.start + (idx + 1) * step,
              };
            });

    const clippedWords = rawWords.filter(
      (w) => w.end > params.clipStart && w.start < params.clipEnd
    );
    if (clippedWords.length === 0) continue;

    const stepSize = chunkLimit > 0 ? chunkLimit : clippedWords.length;
    for (let i = 0; i < clippedWords.length; i += stepSize) {
      const chunk = clippedWords.slice(i, i + stepSize);
      for (let activeIdx = 0; activeIdx < chunk.length; activeIdx++) {
        const activeWord = chunk[activeIdx];
        const wStart = Math.max(0, activeWord.start - params.clipStart) / spd;
        const wEnd =
          Math.max(wStart + 0.08, Math.min(params.clipEnd - params.clipStart, activeWord.end - params.clipStart) / spd);

        const rendered = chunk
          .map((w, idx) => {
            const safe = escapeAssText(w.word);
            if (idx === activeIdx) {
              return `{\\c${highlightColor}\\fscx108\\fscy108}${safe}{\\fscx100\\fscy100\\c${baseColor}}`;
            }
            return `{\\c${baseColor}}${safe}`;
          })
          .join(' ');

        events.push(
          `Dialogue: 0,${toAssTime(wStart)},${toAssTime(wEnd)},Default,,0,0,0,,{\\pos(${xPos},${yPos})}${rendered}`
        );
      }
    }
  }

  if (events.length === 0) return false;
  fs.writeFileSync(params.outPath, [...header, ...events].join('\n'), 'utf-8');
  return true;
}

export interface ExportVideoParams {
  inputVideoPath: string;
  outPath: string;
  startTime: number;
  endTime: number;
  aspectRatio: '9:16' | '16:9' | '1:1';
  cropMode: 'smart_center' | 'blur_bg' | 'manual' | 'make_it_fit' | 'split_stack';
  cropOffsetX: number;
  cropOffsetY?: number;
  cropZoom?: number;
  fitBehavior?: 'cover' | 'contain';
  ambientConfig?: AmbientConfig;
  splitConfig?: SplitConfig;
  quality: '720p' | '1080p';
  playbackSpeed: number;
  masterVolume: number;
  bgMusicPath?: string;
  bgMusicVolume: number;
  captions: TranscriptSegment[];
  captionStyle: CaptionStyleConfig;
  textOverlays?: TimelineTrackItem[];
  videoEffects?: VideoEffectsConfig;
  motion?: MotionConfig;
  audioEffects?: AudioEffectsConfig;
}

export async function exportEditedVideo(params: ExportVideoParams): Promise<string> {
  const duration = Math.max(1, params.endTime - params.startTime);
  const info = await probeVideo(params.inputVideoPath);

  const dims =
    params.aspectRatio === '9:16'
      ? params.quality === '1080p'
        ? { w: 1080, h: 1920 }
        : { w: 720, h: 1280 }
      : params.aspectRatio === '1:1'
        ? params.quality === '1080p'
          ? { w: 1080, h: 1080 }
          : { w: 720, h: 720 }
        : params.quality === '1080p'
          ? { w: 1920, h: 1080 }
          : { w: 1280, h: 720 };

  const speed = Math.min(2, Math.max(0.5, params.playbackSpeed || 1));
  const ptsFactor = (1 / speed).toFixed(4);

  const assPath = path.join(env.exportsDir, `${uuid()}.ass`);
  const hasSubs =
    params.captionStyle?.enabled &&
    buildAssFile({
      segments: params.captions,
      clipStart: params.startTime,
      clipEnd: params.endTime,
      outPath: assPath,
      width: dims.w,
      height: dims.h,
      speed,
      style: params.captionStyle,
    });

  // Build video filter graph
  const amb = params.ambientConfig;
  let vf = '';
  if (params.cropMode === 'split_stack' && params.aspectRatio === '9:16') {
    const sp = params.splitConfig;
    const layout = sp?.layout || 'top_bottom';
    const tx = Math.min(1, Math.max(0, sp?.topX ?? 0.25));
    const ty = Math.min(1, Math.max(0, sp?.topY ?? 0.5));
    const tz = Math.min(2.2, Math.max(1, sp?.topZoom ?? 1));
    const bx = Math.min(1, Math.max(0, sp?.botX ?? 0.75));
    const by = Math.min(1, Math.max(0, sp?.botY ?? 0.5));
    const bz = Math.min(2.2, Math.max(1, sp?.botZoom ?? 1));

    if (layout === 'left_right') {
      const halfW = Math.round(dims.w / 2);
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),split=2[left][right];` +
        `[left]scale=${Math.round(halfW * tz * 2)}:${Math.round(dims.h * tz)}:force_original_aspect_ratio=increase,crop=${halfW}:${dims.h}:(iw-${halfW})*${tx}:(ih-${dims.h})*${ty}[top];` +
        `[right]scale=${Math.round(halfW * bz * 2)}:${Math.round(dims.h * bz)}:force_original_aspect_ratio=increase,crop=${halfW}:${dims.h}:(iw-${halfW})*${bx}:(ih-${dims.h})*${by}[bot];` +
        `[top][bot]hstack=inputs=2`;
    } else {
      const topH = layout === 'focus_70_30' ? Math.round(dims.h * 0.65) : Math.round(dims.h / 2);
      const botH = dims.h - topH;
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),split=2[left][right];` +
        `[left]scale=${Math.round(dims.w * tz)}:${Math.round(topH * tz)}:force_original_aspect_ratio=increase,crop=${dims.w}:${topH}:(iw-${dims.w})*${tx}:(ih-${topH})*${ty}[top];` +
        `[right]scale=${Math.round(dims.w * bz)}:${Math.round(botH * bz)}:force_original_aspect_ratio=increase,crop=${dims.w}:${botH}:(iw-${dims.w})*${bx}:(ih-${botH})*${by}[bot];` +
        `[top][bot]vstack=inputs=2`;
    }
  } else if (params.cropMode === 'blur_bg' && params.aspectRatio !== '16:9') {
    if (amb?.mode === 'color_glow') {
      const hex = (amb.color || '#7c5cff').replace('#', '0x');
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),scale=${dims.w}:-2:force_original_aspect_ratio=decrease[fgscaled];` +
        `color=c=${hex}:s=${dims.w}x${dims.h}:d=${(duration / speed).toFixed(2)}[bgcol];` +
        `[bgcol][fgscaled]overlay=(W-w)/2:(H-h)/2:shortest=1`;
    } else {
      const blurAmt = Math.min(60, Math.max(8, Math.round((amb?.blur ?? 28) * 0.8)));
      const bgBright = Math.min(0, Math.max(-0.6, (amb?.brightness ?? 0.65) - 1)).toFixed(2);
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),split=2[bg][fg];` +
        `[bg]scale=${dims.w}:${dims.h}:force_original_aspect_ratio=increase,crop=${dims.w}:${dims.h},boxblur=${blurAmt}:10,eq=brightness=${bgBright}[bgblur];` +
        `[fg]scale=${dims.w}:-2:force_original_aspect_ratio=decrease[fgscaled];` +
        `[bgblur][fgscaled]overlay=(W-w)/2:(H-h)/2`;
    }
  } else {
    const offsetX = Math.min(1, Math.max(0, params.cropOffsetX ?? 0.5));
    const offsetY = Math.min(1, Math.max(0, params.cropOffsetY ?? 0.5));
    const zoom = Math.min(2.5, Math.max(0.5, params.cropZoom ?? 1));
    if (params.fitBehavior === 'contain') {
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),` +
        `scale=trunc(iw*${zoom}/2)*2:trunc(ih*${zoom}/2)*2,` +
        `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=decrease,` +
        `pad=${dims.w}:${dims.h}:(ow-iw)*${offsetX}:(oh-ih)*${offsetY}:black`;
    } else {
      const scaledW = Math.round(dims.w * zoom);
      const scaledH = Math.round(dims.h * zoom);
      vf =
        `[0:v]trim=start=${params.startTime}:duration=${duration},setpts=${ptsFactor}*(PTS-STARTPTS),` +
        `scale=${scaledW}:${scaledH}:force_original_aspect_ratio=increase,` +
        `crop=${dims.w}:${dims.h}:(iw-${dims.w})*${offsetX}:(ih-${dims.h})*${offsetY}`;
    }
  }

  if (hasSubs) {
    // Escape Windows path for FFmpeg ass filter
    const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    vf += `,ass='${escapedAss}'`;
  }

  // Apply Color Grading & Video Graph Filters
  const fx = params.videoEffects;
  if (fx) {
    const b = Math.max(-0.5, Math.min(0.5, fx.brightness || 0));
    const c = Math.max(0.5, Math.min(2.0, fx.contrast ?? 1));
    const s = Math.max(0, Math.min(2.5, fx.saturation ?? 1));
    if (b !== 0 || c !== 1 || s !== 1) {
      vf += `,eq=brightness=${b.toFixed(2)}:contrast=${c.toFixed(2)}:saturation=${s.toFixed(2)}`;
    }
    if ((fx.blur || 0) > 0) {
      vf += `,boxblur=${Math.min(10, Math.round(fx.blur))}:1`;
    }
    if ((fx.vignette || 0) > 0) {
      vf += `,vignette=angle=PI/${(4 - Math.min(2.5, fx.vignette * 2)).toFixed(2)}`;
    }
  }

  // Apply Motion / Transform (Static rotation/zoom)
  const mot = params.motion;
  if (mot && Math.abs(mot.rotation || 0) > 0.5) {
    const rad = ((mot.rotation * Math.PI) / 180).toFixed(4);
    vf += `,rotate=${rad}:fillcolor=black`;
  }

  vf += `,format=yuv420p[vout]`;

  const args: string[] = ['-y', '-i', params.inputVideoPath];
  const hasBgMusic = params.bgMusicPath && fs.existsSync(params.bgMusicPath);
  if (hasBgMusic && params.bgMusicPath) {
    args.push('-stream_loop', '-1', '-i', params.bgMusicPath);
  }

  let filterComplex = vf;
  const mapArgs: string[] = ['-map', '[vout]'];
  const afx = params.audioEffects;
  const effectiveDur = duration / speed;
  const mainVol = afx?.muted ? 0 : params.masterVolume;

  let audioPost = '';
  if (afx) {
    if (Math.abs(afx.bassGain || 0) > 0.5) {
      audioPost += `,bass=g=${afx.bassGain}`;
    }
    if (Math.abs(afx.trebleGain || 0) > 0.5) {
      audioPost += `,treble=g=${afx.trebleGain}`;
    }
    if ((afx.syncOffsetMs || 0) > 0) {
      const delayMs = Math.round(afx.syncOffsetMs!);
      audioPost += `,adelay=${delayMs}|${delayMs}`;
    }
    if ((afx.fadeIn || 0) > 0) {
      audioPost += `,afade=t=in:st=0:d=${Math.min(effectiveDur / 2, afx.fadeIn).toFixed(2)}`;
    }
    if ((afx.fadeOut || 0) > 0) {
      const fadeDur = Math.min(effectiveDur / 2, afx.fadeOut);
      const fadeStart = Math.max(0, effectiveDur - fadeDur);
      audioPost += `,afade=t=out:st=${fadeStart.toFixed(2)}:d=${fadeDur.toFixed(2)}`;
    }
  }

  const syncShiftSec = (afx?.syncOffsetMs || 0) < 0 ? Math.abs(afx!.syncOffsetMs!) / 1000 : 0;
  const audioStart = params.startTime + syncShiftSec;

  const addedFx = afx?.addedAudio;
  const addedVol = addedFx?.muted ? 0 : params.bgMusicVolume;
  const addedSpd = Math.min(2, Math.max(0.5, addedFx?.speed || 1));
  let addedPost = '';
  if (addedFx) {
    if (addedSpd !== 1) addedPost += `,atempo=${addedSpd}`;
    if (Math.abs(addedFx.bassGain || 0) > 0.5) addedPost += `,bass=g=${addedFx.bassGain}`;
    if (Math.abs(addedFx.trebleGain || 0) > 0.5) addedPost += `,treble=g=${addedFx.trebleGain}`;
    if ((addedFx.offsetMs || 0) > 0) {
      const dMs = Math.round(addedFx.offsetMs);
      addedPost += `,adelay=${dMs}|${dMs}`;
    }
    if ((addedFx.fadeIn || 0) > 0) {
      addedPost += `,afade=t=in:st=0:d=${Math.min(effectiveDur / 2, addedFx.fadeIn).toFixed(2)}`;
    }
    if ((addedFx.fadeOut || 0) > 0) {
      const fDur = Math.min(effectiveDur / 2, addedFx.fadeOut);
      addedPost += `,afade=t=out:st=${Math.max(0, effectiveDur - fDur).toFixed(2)}:d=${fDur.toFixed(2)}`;
    }
  }

  if (info.hasAudio && hasBgMusic) {
    if (afx?.autoDucking) {
      filterComplex += `;[0:a]atrim=start=${audioStart}:duration=${duration},asetpts=PTS-STARTPTS,atempo=${speed},volume=${mainVol}${audioPost},asplit=2[a0][sc];[1:a]volume=${addedVol}${addedPost}[bgm];[bgm][sc]sidechaincompress=threshold=0.02:ratio=6:attack=50:release=350[bgmduck];[a0][bgmduck]amix=inputs=2:duration=first[aout]`;
    } else {
      filterComplex += `;[0:a]atrim=start=${audioStart}:duration=${duration},asetpts=PTS-STARTPTS,atempo=${speed},volume=${mainVol}${audioPost}[a0];[1:a]volume=${addedVol}${addedPost}[a1];[a0][a1]amix=inputs=2:duration=first[aout]`;
    }
    mapArgs.push('-map', '[aout]');
  } else if (info.hasAudio) {
    filterComplex += `;[0:a]atrim=start=${audioStart}:duration=${duration},asetpts=PTS-STARTPTS,atempo=${speed},volume=${mainVol}${audioPost}[aout]`;
    mapArgs.push('-map', '[aout]');
  } else if (hasBgMusic) {
    filterComplex += `;[1:a]atrim=duration=${effectiveDur.toFixed(2)},volume=${addedVol}${addedPost}[aout]`;
    mapArgs.push('-map', '[aout]');
  }

  args.push('-filter_complex', filterComplex, ...mapArgs, '-c:v', 'libx264', '-preset', 'fast');
  if (info.hasAudio || hasBgMusic) {
    args.push('-c:a', 'aac', '-b:a', '128k');
  }
  args.push('-shortest', params.outPath);

  try {
    await runProcess(FFMPEG_BIN, args);
  } finally {
    if (fs.existsSync(assPath)) {
      fs.unlinkSync(assPath);
    }
  }

  return params.outPath;
}

export async function renderStoryboardVideo(params: {
  scenes: StoryboardScene[];
  outPath: string;
  aspectRatio?: '9:16' | '16:9';
  bgMusicPath?: string;
}): Promise<string> {
  const dims = params.aspectRatio === '16:9' ? { w: 1280, h: 720 } : { w: 720, h: 1280 };
  const tempClips: string[] = [];

  try {
    for (const scene of params.scenes) {
      const dur = Math.max(2, scene.duration || 5);
      const clipPath = path.join(env.exportsDir, `scene-${uuid()}.mp4`);
      tempClips.push(clipPath);

      const safeText = (scene.captionText || scene.narration || 'ClipForge AI')
        .replace(/[':]/g, '')
        .slice(0, 60);

      if (scene.mediaPath && fs.existsSync(scene.mediaPath)) {
        const isVideo = /\.(mp4|mov|webm|mkv)$/i.test(scene.mediaPath);
        if (isVideo) {
          await runProcess(FFMPEG_BIN, [
            '-y',
            '-t',
            String(dur),
            '-i',
            scene.mediaPath,
            '-vf',
            `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=increase,crop=${dims.w}:${dims.h},format=yuv420p`,
            '-an',
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            clipPath,
          ]);
        } else {
          await runProcess(FFMPEG_BIN, [
            '-y',
            '-loop',
            '1',
            '-t',
            String(dur),
            '-i',
            scene.mediaPath,
            '-vf',
            `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=increase,crop=${dims.w}:${dims.h},format=yuv420p`,
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            clipPath,
          ]);
        }
      } else {
        const color = scene.bgColor || '#15122b';
        await runProcess(FFMPEG_BIN, [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `color=c=${color}:s=${dims.w}x${dims.h}:d=${dur}`,
          '-vf',
          `drawtext=text='${safeText}':fontcolor=white:fontsize=36:x=(w-text_w)/2:y=(h-text_h)/2,format=yuv420p`,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          clipPath,
        ]);
      }
    }

    const concatListPath = path.join(env.exportsDir, `concat-${uuid()}.txt`);
    fs.writeFileSync(
      concatListPath,
      tempClips.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'),
      'utf-8'
    );

    const totalDur = params.scenes.reduce((acc, s) => acc + Math.max(2, s.duration || 5), 0);

    await runProcess(FFMPEG_BIN, [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-f',
      'lavfi',
      '-i',
      `sine=frequency=260:duration=${totalDur},volume=0.05`,
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-c:a',
      'aac',
      '-shortest',
      params.outPath,
    ]);

    if (fs.existsSync(concatListPath)) {
      fs.unlinkSync(concatListPath);
    }
    return params.outPath;
  } finally {
    for (const c of tempClips) {
      if (fs.existsSync(c)) fs.unlinkSync(c);
    }
  }
}
