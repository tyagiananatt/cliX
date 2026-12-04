import React from 'react';
import type { MotionConfig } from '../../types';

export function applyEasing(
  t: number,
  easing: MotionConfig['easing'] = 'ease_in_out'
): number {
  const x = Math.min(1, Math.max(0, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease_in':
      return x * x * x;
    case 'ease_out':
      return 1 - Math.pow(1 - x, 3);
    case 'spring': {
      const c4 = (2 * Math.PI) / 3;
      return x === 0
        ? 0
        : x === 1
          ? 1
          : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'ease_in_out':
    default:
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
}

interface MotionEasingGraphProps {
  easing: MotionConfig['easing'];
  onChange: (easing: MotionConfig['easing']) => void;
}

export const MotionEasingGraph: React.FC<MotionEasingGraphProps> = ({ easing = 'ease_in_out', onChange }) => {
  const W = 220;
  const H = 80;
  const pts = Array.from({ length: 25 }, (_, i) => {
    const x = i / 24;
    const y = applyEasing(x, easing);
    const px = 10 + x * (W - 20);
    const py = H - 10 - Math.min(1.15, Math.max(-0.15, y)) * (H - 20);
    return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="p-2.5 rounded-xl bg-[#0b0b12] border border-[#222234] space-y-2">
      <div className="flex items-center justify-between text-[10px] text-zinc-400">
        <span>After Effects Easing Graph</span>
        <span className="font-mono text-violet-300">{easing.replace('_', ' ')}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-20 bg-[#0f0f18] rounded-lg border border-[#1d1d2d]">
        <line x1={10} y1={H - 10} x2={W - 10} y2={10} stroke="#27273a" strokeDasharray="3 3" />
        <path d={pts} fill="none" stroke="#a78bfa" strokeWidth={2.2} />
      </svg>
      <div className="grid grid-cols-3 gap-1">
        {(
          [
            { id: 'linear', label: 'Linear' },
            { id: 'ease_in', label: 'Ease In' },
            { id: 'ease_out', label: 'Ease Out' },
            { id: 'ease_in_out', label: 'Bezier' },
            { id: 'spring', label: 'Spring' },
          ] as const
        ).map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onChange(e.id)}
            className={`py-1 rounded text-[10px] font-medium border ${
              easing === e.id
                ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                : 'bg-[#141420] border-[#262638] text-zinc-400'
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>
    </div>
  );
};
