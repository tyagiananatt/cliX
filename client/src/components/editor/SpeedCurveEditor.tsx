import React, { useRef } from 'react';
import { Gauge, RotateCcw } from 'lucide-react';
import type { SpeedCurveConfig } from '../../types';

export const SPEED_PRESETS: Array<{
  id: SpeedCurveConfig['preset'];
  label: string;
  points: Array<{ x: number; speed: number }>;
}> = [
  {
    id: 'normal',
    label: 'Normal (1x)',
    points: [
      { x: 0, speed: 1 },
      { x: 0.25, speed: 1 },
      { x: 0.5, speed: 1 },
      { x: 0.75, speed: 1 },
      { x: 1, speed: 1 },
    ],
  },
  {
    id: 'montage',
    label: 'Montage',
    points: [
      { x: 0, speed: 1.8 },
      { x: 0.25, speed: 0.6 },
      { x: 0.5, speed: 2.2 },
      { x: 0.75, speed: 0.7 },
      { x: 1, speed: 1.6 },
    ],
  },
  {
    id: 'hero',
    label: 'Hero Time',
    points: [
      { x: 0, speed: 2.4 },
      { x: 0.3, speed: 0.4 },
      { x: 0.5, speed: 0.35 },
      { x: 0.7, speed: 0.45 },
      { x: 1, speed: 2.2 },
    ],
  },
  {
    id: 'bullet',
    label: 'Bullet',
    points: [
      { x: 0, speed: 2.8 },
      { x: 0.2, speed: 2.4 },
      { x: 0.5, speed: 0.35 },
      { x: 0.8, speed: 2.4 },
      { x: 1, speed: 2.8 },
    ],
  },
  {
    id: 'jump_cut',
    label: 'Jump Cut',
    points: [
      { x: 0, speed: 1.0 },
      { x: 0.25, speed: 2.6 },
      { x: 0.5, speed: 0.6 },
      { x: 0.75, speed: 2.6 },
      { x: 1, speed: 1.0 },
    ],
  },
  {
    id: 'flash_in',
    label: 'Flash In',
    points: [
      { x: 0, speed: 3.0 },
      { x: 0.25, speed: 1.8 },
      { x: 0.5, speed: 1.0 },
      { x: 0.75, speed: 1.0 },
      { x: 1, speed: 1.0 },
    ],
  },
  {
    id: 'flash_out',
    label: 'Flash Out',
    points: [
      { x: 0, speed: 1.0 },
      { x: 0.25, speed: 1.0 },
      { x: 0.5, speed: 1.0 },
      { x: 0.75, speed: 1.8 },
      { x: 1, speed: 3.0 },
    ],
  },
];

export function sampleSpeedCurve(points: Array<{ x: number; speed: number }>, progress: number): number {
  if (!points || points.length === 0) return 1;
  const p = Math.min(1, Math.max(0, progress));
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (p >= a.x && p <= b.x) {
      const span = Math.max(0.001, b.x - a.x);
      const t = (p - a.x) / span;
      // Smoothstep interpolation
      const st = t * t * (3 - 2 * t);
      return Number((a.speed + (b.speed - a.speed) * st).toFixed(2));
    }
  }
  return points[points.length - 1].speed;
}

interface SpeedCurveEditorProps {
  speedCurve: SpeedCurveConfig;
  progress: number;
  onChange: (patch: Partial<SpeedCurveConfig>) => void;
}

export const SpeedCurveEditor: React.FC<SpeedCurveEditorProps> = ({
  speedCurve,
  progress,
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 256;
  const H = 128;
  const MIN_SPD = 0.25;
  const MAX_SPD = 3.5;

  const toX = (x: number) => 12 + x * (W - 24);
  const toY = (spd: number) => {
    const norm = (Math.min(MAX_SPD, Math.max(MIN_SPD, spd)) - MIN_SPD) / (MAX_SPD - MIN_SPD);
    return H - 12 - norm * (H - 24);
  };

  const startDragPoint = (idx: number) => (e: React.MouseEvent) => {
    e.stopPropagation();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();

    const onMove = (ev: MouseEvent) => {
      const relY = (ev.clientY - rect.top) / rect.height;
      const norm = 1 - Math.min(1, Math.max(0, (relY * H - 12) / (H - 24)));
      const nextSpd = Number((MIN_SPD + norm * (MAX_SPD - MIN_SPD)).toFixed(2));
      const nextPoints = speedCurve.points.map((pt, i) =>
        i === idx ? { ...pt, speed: nextSpd } : pt
      );
      onChange({ preset: 'custom', points: nextPoints });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Build smooth SVG polyline path sampled at 32 steps
  const pathD = Array.from({ length: 33 }, (_, i) => {
    const x = i / 32;
    const spd = sampleSpeedCurve(speedCurve.points, x);
    return `${i === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(spd).toFixed(1)}`;
  }).join(' ');

  const currentSpd = sampleSpeedCurve(speedCurve.points, progress);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 text-cyan-400" />
          Speed Curve (Velocity)
        </span>
        <button
          onClick={() => onChange({ preset: 'normal', points: SPEED_PRESETS[0].points })}
          className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      {/* Presets Grid */}
      <div className="grid grid-cols-2 gap-1.5">
        {SPEED_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => onChange({ preset: p.id, points: p.points })}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border text-left transition ${
              speedCurve.preset === p.id
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-[#141420] border-[#262638] text-zinc-400 hover:text-white'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Interactive SVG Velocity Graph */}
      <div className="p-2 rounded-xl bg-[#0b0b12] border border-[#222234] space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-zinc-400">Drag nodes to ramp speed</span>
          <span className="font-mono text-cyan-300 font-semibold">{currentSpd.toFixed(2)}x</span>
        </div>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-32 bg-[#0f0f18] rounded-lg border border-[#1d1d2d] select-none"
        >
          {/* 1.0x Baseline */}
          <line
            x1={12}
            y1={toY(1)}
            x2={W - 12}
            y2={toY(1)}
            stroke="#3f3f5c"
            strokeDasharray="4 4"
            strokeWidth={1}
          />
          <text x={14} y={toY(1) - 3} fill="#71717a" fontSize={8}>
            1.0x
          </text>

          {/* Curve Path */}
          <path d={pathD} fill="none" stroke="#22d3ee" strokeWidth={2.5} />

          {/* Live Playhead Indicator */}
          <line
            x1={toX(progress)}
            y1={6}
            x2={toX(progress)}
            y2={H - 6}
            stroke="#f43f5e"
            strokeWidth={1.2}
          />
          <circle cx={toX(progress)} cy={toY(currentSpd)} r={3.5} fill="#f43f5e" />

          {/* Draggable Control Points */}
          {speedCurve.points.map((pt, idx) => (
            <g key={idx} onMouseDown={startDragPoint(idx)} className="cursor-ns-resize">
              <circle
                cx={toX(pt.x)}
                cy={toY(pt.speed)}
                r={5.5}
                fill="#7c5cff"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          ))}
        </svg>
      </div>

      <div className="space-y-1.5 text-xs text-zinc-300">
        <label className="flex items-center justify-between cursor-pointer">
          <span>Optical Flow Smooth Slow-Mo</span>
          <input
            type="checkbox"
            checked={speedCurve.smoothSlowMo}
            onChange={(e) => onChange({ smoothSlowMo: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span>Keep Audio Pitch Locked</span>
          <input
            type="checkbox"
            checked={speedCurve.pitchLock}
            onChange={(e) => onChange({ pitchLock: e.target.checked })}
          />
        </label>
      </div>
    </div>
  );
};
