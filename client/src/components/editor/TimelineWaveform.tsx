import React, { useEffect, useRef, useState } from 'react';

const waveformCache = new Map<string, number[]>();

async function extractPeaks(src: string, sampleCount = 120): Promise<number[]> {
  if (waveformCache.has(src)) {
    return waveformCache.get(src)!;
  }
  const res = await fetch(src);
  const buf = await res.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuf = await ctx.decodeAudioData(buf);
    const ch = audioBuf.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(ch.length / sampleCount));
    const peaks: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      let max = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize && start + j < ch.length; j += 4) {
        const v = Math.abs(ch[start + j]);
        if (v > max) max = v;
      }
      peaks.push(Math.min(1, max * 1.4));
    }
    waveformCache.set(src, peaks);
    return peaks;
  } finally {
    void ctx.close();
  }
}

interface TimelineWaveformProps {
  src?: string;
  color?: string;
}

export const TimelineWaveform: React.FC<TimelineWaveformProps> = ({
  src,
  color = 'rgba(34, 211, 238, 0.45)',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [peaks, setPeaks] = useState<number[] | null>(null);

  useEffect(() => {
    if (!src) return;
    let active = true;
    extractPeaks(src)
      .then((p) => {
        if (active) setPeaks(p);
      })
      .catch(() => {
        if (active) {
          // Graceful visual fallback if codec/CORS prevents decode
          setPeaks(Array.from({ length: 60 }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.45))));
        }
      });
    return () => {
      active = false;
    };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;

    const step = w / peaks.length;
    peaks.forEach((p, idx) => {
      const barH = Math.max(2, p * (h - 4));
      const y = (h - barH) / 2;
      ctx.fillRect(idx * step, y, Math.max(1, step - 1), barH);
    });
  }, [peaks, color]);

  if (!src) return null;

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={28}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
    />
  );
};
