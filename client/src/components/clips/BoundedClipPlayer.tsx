import React, { useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import type { TranscriptSegment } from '../../types';

interface BoundedClipPlayerProps {
  src: string;
  startTime: number;
  endTime: number;
  duration: number;
  transcript?: TranscriptSegment[];
}

export const BoundedClipPlayer: React.FC<BoundedClipPlayerProps> = ({
  src,
  startTime,
  endTime,
  duration,
  transcript = [],
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [relTime, setRelTime] = useState(0);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < startTime || v.currentTime >= endTime) {
        v.currentTime = startTime;
      }
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const activeCaption = transcript.find(
    (s) => startTime + relTime >= s.start && startTime + relTime <= s.end
  );
  const pct = Math.min(100, Math.max(0, (relTime / Math.max(1, duration)) * 100));

  return (
    <div
      onClick={togglePlay}
      className="relative rounded-xl overflow-hidden bg-black aspect-video cursor-pointer group border border-[#222236]"
    >
      <video
        ref={videoRef}
        src={`${src}#t=${startTime},${endTime}`}
        preload="metadata"
        playsInline
        onLoadedMetadata={(e) => {
          e.currentTarget.currentTime = startTime;
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (t >= endTime) {
            e.currentTarget.currentTime = startTime;
            setRelTime(0);
          } else {
            setRelTime(Math.max(0, t - startTime));
          }
        }}
        onEnded={() => setPlaying(false)}
        className="w-full h-full object-cover"
      />

      {/* Play / Pause Overlay */}
      <div
        className={`absolute inset-0 flex items-center justify-center bg-black/25 transition ${
          playing ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="w-10 h-10 rounded-full bg-violet-600/90 text-white flex items-center justify-center shadow-lg">
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </div>
      </div>

      {/* Live Synced Caption */}
      {activeCaption && playing && (
        <div className="absolute inset-x-3 bottom-6 text-center pointer-events-none">
          <span className="inline-block px-2 py-0.5 rounded bg-black/75 text-white text-[11px] font-semibold line-clamp-1">
            {activeCaption.text}
          </span>
        </div>
      )}

      {/* Cut-Clip Progress Bar & Timecode */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pt-3 pb-1.5 space-y-1 pointer-events-none">
        <div className="h-1 rounded-full bg-white/20 overflow-hidden">
          <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-300">
          <span>{relTime.toFixed(1)}s</span>
          <span>{Math.round(duration)}s</span>
        </div>
      </div>
    </div>
  );
};
