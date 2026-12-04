export interface CurvePoint {
  x: number;
  speed: number;
}

/**
 * Inserts a localized velocity spike or dip centered at `progress` (0..1)
 * without destroying the rest of the curve.
 */
export function buildMomentPunchCurve(
  currentPoints: CurvePoint[],
  progress: number,
  targetSpeed: number,
  radius = 0.1
): CurvePoint[] {
  const p = Math.min(0.95, Math.max(0.05, progress));
  const leftX = Math.max(0, Number((p - radius).toFixed(3)));
  const rightX = Math.min(1, Number((p + radius).toFixed(3)));

  // Sample baseline speed at left/right from existing curve
  const sampleAt = (xVal: number): number => {
    for (let i = 0; i < currentPoints.length - 1; i++) {
      const a = currentPoints[i];
      const b = currentPoints[i + 1];
      if (xVal >= a.x && xVal <= b.x) {
        const span = Math.max(0.001, b.x - a.x);
        const t = (xVal - a.x) / span;
        return Number((a.speed + (b.speed - a.speed) * t).toFixed(2));
      }
    }
    return 1;
  };

  const kept = currentPoints.filter((pt) => pt.x < leftX - 0.02 || pt.x > rightX + 0.02);
  const next = [
    ...kept,
    { x: leftX, speed: sampleAt(leftX) },
    { x: Number(p.toFixed(3)), speed: Number(targetSpeed.toFixed(2)) },
    { x: rightX, speed: sampleAt(rightX) },
  ].sort((a, b) => a.x - b.x);

  if (next[0]?.x > 0) next.unshift({ x: 0, speed: 1 });
  if (next[next.length - 1]?.x < 1) next.push({ x: 1, speed: 1 });
  return next;
}

/**
 * Sound-Reactive Video Velocity:
 * Decodes audio peaks and maps loud moments -> speed bursts (or contrast) & quiet -> smooth slow-mo.
 */
export async function analyzeAudioPeaksToCurve(src: string): Promise<CurvePoint[]> {
  try {
    const res = await fetch(src);
    const buf = await res.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuf = await ctx.decodeAudioData(buf);
      const ch = audioBuf.getChannelData(0);
      const buckets = 7;
      const block = Math.max(1, Math.floor(ch.length / buckets));
      const rmsList: number[] = [];
      for (let i = 0; i < buckets; i++) {
        let sum = 0;
        const start = i * block;
        for (let j = 0; j < block; j += 16) {
          const v = ch[start + j] || 0;
          sum += v * v;
        }
        rmsList.push(Math.sqrt(sum / Math.max(1, block / 16)));
      }
      const maxRms = Math.max(0.001, ...rmsList);
      return rmsList.map((r, i) => {
        const norm = r / maxRms; // 0..1
        const speed = Number((0.55 + norm * 1.95).toFixed(2)); // 0.55x .. 2.5x
        return { x: Number((i / (buckets - 1)).toFixed(2)), speed };
      });
    } finally {
      void ctx.close();
    }
  } catch {
    // Fallback rhythmic curve
    return [
      { x: 0, speed: 1.0 },
      { x: 0.2, speed: 1.85 },
      { x: 0.4, speed: 0.7 },
      { x: 0.6, speed: 2.1 },
      { x: 0.8, speed: 0.8 },
      { x: 1, speed: 1.4 },
    ];
  }
}

/**
 * Video-Reactive Audio Velocity:
 * Uses detected visual scene transitions to boost audio velocity & energy at cut points.
 */
export function buildSceneReactiveAudioCurve(
  sceneBoundaries: number[],
  trimStart: number,
  duration: number
): CurvePoint[] {
  const relCuts = sceneBoundaries
    .map((s) => (s - trimStart) / Math.max(1, duration))
    .filter((x) => x > 0.08 && x < 0.92)
    .slice(0, 3);

  if (relCuts.length === 0) {
    return [
      { x: 0, speed: 1.0 },
      { x: 0.3, speed: 1.35 },
      { x: 0.5, speed: 1.65 },
      { x: 0.75, speed: 1.25 },
      { x: 1, speed: 1.0 },
    ];
  }

  let pts: CurvePoint[] = [
    { x: 0, speed: 1 },
    { x: 0.5, speed: 1 },
    { x: 1, speed: 1 },
  ];
  for (const cutX of relCuts) {
    pts = buildMomentPunchCurve(pts, cutX, 1.75, 0.08);
  }
  return pts;
}
