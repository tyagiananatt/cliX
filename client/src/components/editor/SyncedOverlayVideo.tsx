import React, { useEffect, useRef } from 'react';
import type { TimelineTrackItem } from '../../types';

interface SyncedOverlayVideoProps {
  item: TimelineTrackItem;
  timelineTime: number;
  isPlaying: boolean;
  playbackRate: number;
  selected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}

export const SyncedOverlayVideo: React.FC<SyncedOverlayVideoProps> = ({
  item,
  timelineTime,
  isPlaying,
  playbackRate,
  selected,
  onMouseDown,
}) => {
  const vidRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = vidRef.current;
    if (!el) return;

    const targetTime = item.trimStart + Math.max(0, timelineTime - item.startTime);
    if (Math.abs(el.currentTime - targetTime) > 0.35) {
      el.currentTime = targetTime;
    }

    el.playbackRate = playbackRate;
    el.volume = Math.min(1, Math.max(0, item.volume ?? 0.5));
    el.muted = (item.volume ?? 0.5) === 0;

    if (isPlaying) {
      if (el.paused) {
        void el.play().catch(() => {});
      }
    } else if (!el.paused) {
      el.pause();
    }
  }, [timelineTime, isPlaying, playbackRate, item.startTime, item.trimStart, item.volume]);

  if (!item.src) return null;

  return (
    <video
      ref={vidRef}
      src={item.src}
      playsInline
      onMouseDown={onMouseDown}
      style={{
        left: `${item.style?.x ?? 70}%`,
        top: `${item.style?.y ?? 25}%`,
        width: `${item.style?.fontSize || 38}%`,
        transform: 'translate(-50%, -50%)',
        mixBlendMode: (item.style?.blendMode || 'normal') as React.CSSProperties['mixBlendMode'],
      }}
      className={`absolute z-20 rounded-xl shadow-2xl border-2 cursor-move object-cover ${
        selected ? 'border-cyan-400' : 'border-white/30'
      }`}
    />
  );
};
