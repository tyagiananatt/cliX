import React, { useEffect, useRef } from 'react';

interface AudioSpectrumMeterProps {
  videoEl: HTMLMediaElement | null;
  isPlaying: boolean;
  bassGain: number;
  trebleGain: number;
  muted: boolean;
}

const audioPipelines = new WeakMap<
  HTMLMediaElement,
  {
    ctx: AudioContext;
    bass: BiquadFilterNode;
    treble: BiquadFilterNode;
    analyser: AnalyserNode;
  }
>();

export const AudioSpectrumMeter: React.FC<AudioSpectrumMeterProps> = ({
  videoEl,
  isPlaying,
  bassGain,
  trebleGain,
  muted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bassNodeRef = useRef<BiquadFilterNode | null>(null);
  const trebleNodeRef = useRef<BiquadFilterNode | null>(null);

  useEffect(() => {
    if (!videoEl) return;
    const existing = audioPipelines.get(videoEl);
    if (existing) {
      ctxRef.current = existing.ctx;
      bassNodeRef.current = existing.bass;
      trebleNodeRef.current = existing.treble;
      analyserRef.current = existing.analyser;
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(videoEl);

      const bass = audioCtx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 200;

      const treble = audioCtx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 3000;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;

      source.connect(bass);
      bass.connect(treble);
      treble.connect(analyser);
      analyser.connect(audioCtx.destination);

      audioPipelines.set(videoEl, { ctx: audioCtx, bass, treble, analyser });
      ctxRef.current = audioCtx;
      bassNodeRef.current = bass;
      trebleNodeRef.current = treble;
      analyserRef.current = analyser;
    } catch {
      // MediaElementSource may fail if already connected or unsupported
    }
  }, [videoEl]);

  useEffect(() => {
    if (ctxRef.current && isPlaying && ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (bassNodeRef.current) bassNodeRef.current.gain.value = bassGain;
    if (trebleNodeRef.current) trebleNodeRef.current.gain.value = trebleGain;
  }, [bassGain, trebleGain]);

  useEffect(() => {
    if (videoEl) {
      videoEl.muted = muted;
    }
  }, [videoEl, muted]);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bars = 28;
      const barW = w / bars - 2;
      const analyser = analyserRef.current;
      const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
      if (analyser && data && isPlaying && !muted) {
        analyser.getByteFrequencyData(data);
      }

      for (let i = 0; i < bars; i++) {
        const val = data && isPlaying && !muted ? data[i % data.length] / 255 : 0.08;
        const barH = Math.max(3, val * (h - 4));
        const grad = ctx.createLinearGradient(0, h - barH, 0, h);
        grad.addColorStop(0, '#22d3ee');
        grad.addColorStop(1, '#7c5cff');
        ctx.fillStyle = grad;
        ctx.fillRect(i * (barW + 2), h - barH, barW, barH);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, muted]);

  return (
    <div className="p-2.5 rounded-xl bg-[#0b0b12] border border-[#222234] space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-zinc-400">
        <span>Real-Time Audio Spectrum</span>
        <span className="font-mono text-cyan-300">
          {muted ? 'MUTED' : isPlaying ? 'LIVE' : 'IDLE'}
        </span>
      </div>
      <canvas ref={canvasRef} width={240} height={46} className="w-full h-11 rounded" />
    </div>
  );
};
