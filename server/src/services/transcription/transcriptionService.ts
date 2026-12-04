import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { env } from '../../config/env.js';
import type { TranscriptSegment, TranscriptWord } from '../../types/models.js';

function buildWordsForSegment(text: string, start: number, end: number): TranscriptWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const totalDur = Math.max(0.4, end - start);
  const step = totalDur / tokens.length;
  return tokens.map((word, idx) => ({
    word,
    start: Number((start + idx * step).toFixed(2)),
    end: Number((start + (idx + 1) * step).toFixed(2)),
  }));
}

async function transcribeWithPythonWorker(
  audioPath: string,
  language: 'en' | 'hi'
): Promise<TranscriptSegment[] | null> {
  if (!env.usePythonWorker) return null;
  const scriptPath = path.join(env.rootDir, 'ai-worker', 'main.py');
  if (!fs.existsSync(scriptPath)) return null;

  return new Promise((resolve) => {
    const proc = spawn(env.pythonPath, [scriptPath, '--audio', audioPath, '--lang', language], {
      windowsHide: true,
    });
    let stdout = '';
    proc.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    proc.on('close', (code) => {
      if (code !== 0) {
        resolve(null);
        return;
      }
      try {
        const parsed = JSON.parse(stdout) as { segments?: TranscriptSegment[] };
        resolve(parsed.segments || null);
      } catch {
        resolve(null);
      }
    });
    proc.on('error', () => resolve(null));
  });
}

async function transcribeWithOpenAI(
  audioPath: string,
  language: 'en' | 'hi'
): Promise<TranscriptSegment[] | null> {
  if (!env.openaiApiKey || !fs.existsSync(audioPath)) return null;
  try {
    const buffer = fs.readFileSync(audioPath);
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: 'audio/wav' }), 'audio.wav');
    form.append('model', 'whisper-1');
    form.append('response_format', 'verbose_json');
    form.append('language', language);

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.openaiApiKey}` },
      body: form,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      segments?: Array<{ id?: number; start: number; end: number; text: string }>;
    };
    if (!data.segments) return null;
    return data.segments.map((s, idx) => ({
      id: `seg-${idx + 1}`,
      start: Number(s.start.toFixed(2)),
      end: Number(s.end.toFixed(2)),
      text: s.text.trim(),
      words: buildWordsForSegment(s.text, s.start, s.end),
    }));
  } catch {
    return null;
  }
}

export function generateDemoTranscript(duration: number, language: 'en' | 'hi'): TranscriptSegment[] {
  const safeDur = Math.max(15, duration || 45);
  const enLines = [
    'Why do 90% of creators quit within their first three months of posting?',
    'It is rarely because of bad camera gear or lack of editing skills.',
    'The real reason is they treat every single upload like a lottery ticket instead of a system.',
    'When you build a repeatable workflow, you stop burning out on blank timelines.',
    'Start by finding the one moment in your long video where the energy shifts.',
    'Hook the viewer in the first two seconds with a clear tension or bold question.',
    'Then let the story breathe—never cut a thought right in the middle of a sentence.',
    'Finish with a crisp takeaway that makes people want to save and revisit your clip.',
  ];

  const hiLines = [
    'ज्यादातर क्रिएटर्स शुरुआती तीन महीनों में ही वीडियो बनाना क्यों छोड़ देते हैं?',
    'इसकी वजह खराब कैमरा या एडिटिंग की कमी नहीं होती।',
    'असली कारण यह है कि वे एक सही सिस्टम बनाने के बजाय हर वीडियो को किस्मत पर छोड़ देते हैं।',
    'जब आप एक आसान वर्कफ़्लो बनाते हैं, तो कंटेंट बनाना तेज़ और मज़ेदार हो जाता है।',
    'सबसे पहले अपने लंबे वीडियो से वह हिस्सा चुनें जहाँ कहानी में सबसे बड़ा मोड़ आता है।',
    'पहले दो सेकंड में एक दमदार हुक दें ताकि दर्शक रुककर पूरा वीडियो देखें।',
  ];

  const lines = language === 'hi' ? hiLines : enLines;
  const segDur = safeDur / lines.length;

  return lines.map((text, idx) => {
    const start = Number((idx * segDur).toFixed(2));
    const end = Number(((idx + 1) * segDur - 0.15).toFixed(2));
    return {
      id: `seg-${idx + 1}`,
      start,
      end,
      text,
      words: buildWordsForSegment(text, start, end),
    };
  });
}

export async function transcribeVideoAudio(params: {
  audioPath: string | null;
  duration: number;
  language: 'en' | 'hi';
}): Promise<{ segments: TranscriptSegment[]; source: string }> {
  if (params.audioPath && fs.existsSync(params.audioPath)) {
    const pyResult = await transcribeWithPythonWorker(params.audioPath, params.language);
    if (pyResult && pyResult.length > 0) {
      return { segments: pyResult, source: 'faster-whisper' };
    }

    const oaiResult = await transcribeWithOpenAI(params.audioPath, params.language);
    if (oaiResult && oaiResult.length > 0) {
      return { segments: oaiResult, source: 'openai-whisper' };
    }
  }

  return {
    segments: generateDemoTranscript(params.duration, params.language),
    source: 'demo-transcript-fallback',
  };
}
