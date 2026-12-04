import React, { useRef, useState } from 'react';
import {
  Play,
  Pause,
  Scissors,
  ZoomIn,
  ZoomOut,
  Magnet,
  BookmarkPlus,
  Trash2,
  Diamond,
  Unlink,
  Sparkles,
  Plus,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { TimelineWaveform } from './TimelineWaveform';
import type { EditConfig, TimelineTrackItem } from '../../types';

interface InteractiveTimelineProps {
  config: EditConfig;
  projectVideoUrl?: string;
  silenceBoundaries?: number[];
  totalDuration: number;
  currentTime: number;
  isPlaying: boolean;
  zoom: number;
  selectedItemId: string | null;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onZoom: (z: number) => void;
  onSelectItem: (id: string | null) => void;
  onUpdateItem: (id: string, patch: Partial<TimelineTrackItem>) => void;
  onSplitItem: (id: string) => void;
  onRippleDelete: (id: string) => void;
  onDetachAudio: () => void;
  onAddMarker: (time: number, label: string, kind: 'pause' | 'beat' | 'user') => void;
  onRemoveMarker: (id: string) => void;
  onAddKeyframe: (property: 'scale' | 'opacity' | 'volume', value: number) => void;
  onRemoveKeyframe: (id: string) => void;
  onAddTrackMedia: (track: 'video' | 'video2' | 'audio' | 'overlay', file: File) => void;
  videoMuted: boolean;
  audioTrackMuted: boolean;
  onToggleVideoMute: () => void;
  onToggleAudioTrackMute: () => void;
  onMomentPunch: () => void;
}

export const InteractiveTimeline: React.FC<InteractiveTimelineProps> = ({
  config,
  projectVideoUrl,
  silenceBoundaries = [],
  totalDuration,
  currentTime,
  isPlaying,
  zoom,
  selectedItemId,
  onTogglePlay,
  onSeek,
  onZoom,
  onSelectItem,
  onUpdateItem,
  onSplitItem,
  onRippleDelete,
  onDetachAudio,
  onAddMarker,
  onRemoveMarker,
  onAddKeyframe,
  onRemoveKeyframe,
  onAddTrackMedia,
  videoMuted,
  audioTrackMuted,
  onToggleVideoMute,
  onToggleAudioTrackMute,
  onMomentPunch,
}) => {
  const tracksContainerRef = useRef<HTMLDivElement | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [razorMode, setRazorMode] = useState(false);
  const [dragTooltip, setDragTooltip] = useState<string | null>(null);

  const snapTime = (t: number): number => {
    if (!snapEnabled) return t;
    const candidates = [currentTime, ...(config.markers || []).map((m) => m.time)];
    for (const c of candidates) {
      if (Math.abs(t - c) < 0.35) return c;
    }
    return t;
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(Number((ratio * totalDuration).toFixed(2)));
  };

  const startDragItem = (
    e: React.MouseEvent,
    item: TimelineTrackItem,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    if (razorMode && mode === 'move') {
      const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
      const clickRatio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      onSeek(Number((clickRatio * totalDuration).toFixed(2)));
      onSelectItem(item.id);
      setTimeout(() => onSplitItem(item.id), 0);
      setRazorMode(false);
      return;
    }

    onSelectItem(item.id);
    const trackEl = tracksContainerRef.current;
    if (!trackEl) return;
    const trackWidth = trackEl.getBoundingClientRect().width;
    const startX = e.clientX;
    const origStart = item.startTime;
    const origDur = item.duration;
    const origTrimStart = item.trimStart;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const dt = (dx / Math.max(200, trackWidth)) * totalDuration;

      if (mode === 'move') {
        const nextStart = Math.max(0, Number(snapTime(origStart + dt).toFixed(2)));
        onUpdateItem(item.id, { startTime: nextStart });
        setDragTooltip(`Start: ${nextStart.toFixed(1)}s`);
      } else if (mode === 'trim-left') {
        const clampedDt = Math.min(origDur - 0.8, Math.max(-origStart, dt));
        const nextStart = Number((origStart + clampedDt).toFixed(2));
        const nextDur = Number((origDur - clampedDt).toFixed(2));
        const nextTrimStart = Math.max(0, Number((origTrimStart + clampedDt).toFixed(2)));
        onUpdateItem(item.id, {
          startTime: nextStart,
          duration: nextDur,
          trimStart: nextTrimStart,
        });
        setDragTooltip(`${nextStart.toFixed(1)}s (${nextDur.toFixed(1)}s)`);
      } else {
        const nextDur = Math.max(0.8, Number((origDur + dt).toFixed(2)));
        onUpdateItem(item.id, {
          duration: nextDur,
          trimEnd: Number((origTrimStart + nextDur).toFixed(2)),
        });
        setDragTooltip(`Dur: ${nextDur.toFixed(1)}s`);
      }
    };

    const onUp = () => {
      setDragTooltip(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleAutoDetectPauseMarkers = () => {
    const baseTrim = config.items.find((i) => i.type === 'video')?.trimStart || 0;
    const relPauses = silenceBoundaries
      .map((s) => Number((s - baseTrim).toFixed(2)))
      .filter((t) => t > 0.5 && t < totalDuration - 0.5);

    if (relPauses.length > 0) {
      relPauses.slice(0, 8).forEach((t, i) => onAddMarker(t, `Pause ${i + 1}`, 'pause'));
    } else {
      // Beat-grid fallback every 4s
      for (let t = 4; t < totalDuration; t += 4) {
        onAddMarker(t, `Beat ${Math.round(t / 4)}`, 'beat');
      }
    }
  };

  const playheadPct = Math.min(100, Math.max(0, (currentTime / Math.max(1, totalDuration)) * 100));
  const rulerTicks = Array.from({ length: 9 }, (_, i) => Number(((i / 8) * totalDuration).toFixed(1)));

  return (
    <div className="editor-timeline h-60 border-t border-[#1f1f2e] bg-[#0b0b11] flex flex-col shrink-0 select-none">
      {/* Toolbar */}
      <div className="editor-timeline-toolbar h-10 px-4 border-b border-[#1a1a28] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={onTogglePlay}
            className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>

          <button
            onClick={() => setRazorMode((r) => !r)}
            title="Razor Tool: Click any timeline bar to split"
            className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1 transition ${
              razorMode
                ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                : 'bg-[#151520] border-[#262638] text-zinc-300 hover:text-white'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            {razorMode ? 'Razor Active' : 'Razor'}
          </button>

          <button
            onClick={() => selectedItemId && onSplitItem(selectedItemId)}
            disabled={!selectedItemId}
            className="px-2.5 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-zinc-300 hover:text-white disabled:opacity-40"
          >
            Split at Playhead
          </button>

          <button
            onClick={() => selectedItemId && onRippleDelete(selectedItemId)}
            disabled={!selectedItemId}
            title="Ripple Delete (remove & close gap)"
            className="px-2.5 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-rose-300 hover:bg-rose-500/15 disabled:opacity-40 flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Ripple Del
          </button>

          <button
            onClick={onDetachAudio}
            title="Detach original audio onto independent Audio track"
            className="px-2.5 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-cyan-300 hover:bg-cyan-500/15 flex items-center gap-1"
          >
            <Unlink className="w-3.5 h-3.5" />
            Detach Audio
          </button>

          <button
            onClick={() => onAddMarker(currentTime, 'Marker', 'user')}
            title="Add Marker at Playhead"
            className="px-2 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-amber-300 hover:bg-amber-500/15 flex items-center gap-1"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleAutoDetectPauseMarkers}
            title="Auto-detect pause & beat snap markers"
            className="px-2.5 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-amber-200 hover:bg-amber-500/15 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            Beat/Pause Pins
          </button>

          <button
            onClick={() => onAddKeyframe('scale', config.motion?.scale || 1.15)}
            title="Add Scale Keyframe Diamond at Playhead"
            className="px-2.5 py-1 rounded-lg bg-[#151520] border border-[#262638] text-xs text-violet-300 hover:bg-violet-500/15 flex items-center gap-1"
          >
            <Diamond className="w-3 h-3" />
            +Keyframe
          </button>

          <button
            onClick={onMomentPunch}
            title="Drop High-Tone / Speed Punch at current playhead (Shortcut: P)"
            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-200 flex items-center gap-1"
          >
            <Zap className="w-3 h-3" />
            Punch
          </button>
        </div>

        <div className="flex items-center gap-2">
          {dragTooltip && (
            <span className="px-2 py-0.5 rounded bg-violet-600 text-[10px] font-mono text-white">
              {dragTooltip}
            </span>
          )}
          <button
            onClick={() => setSnapEnabled((s) => !s)}
            title="Magnetic Snap"
            className={`p-1.5 rounded-lg border text-xs ${
              snapEnabled
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                : 'bg-[#151520] border-[#262638] text-zinc-500'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => onZoom(zoom - 0.25)} className="p-1 text-zinc-400 hover:text-white">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-zinc-400">{Math.round(zoom * 100)}%</span>
          <button onClick={() => onZoom(zoom + 0.25)} className="p-1 text-zinc-400 hover:text-white">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Timeline Area */}
      <div className="editor-timeline-body flex-1 overflow-x-auto overflow-y-auto px-3 py-2">
        <div
          style={{ width: `${Math.max(100, zoom * 100)}%` }}
          className="editor-timeline-content min-w-full space-y-1.5 relative"
        >
          {/* Ruler + Markers + Keyframe Diamonds */}
          <div className="editor-timeline-ruler-row flex items-center gap-2">
            <span className="editor-timeline-readout w-24 text-[10px] font-mono text-zinc-500 shrink-0">
              TIMELINE&nbsp; • &nbsp;{currentTime.toFixed(1)} / {totalDuration.toFixed(1)}s
            </span>
            <div
              onClick={handleRulerClick}
              className="editor-timeline-ruler flex-1 h-6 rounded bg-[#12121b] border border-[#1f1f2e] relative cursor-pointer"
            >
              {rulerTicks.map((t, idx) => (
                <div
                  key={idx}
                  style={{ left: `${(idx / 8) * 100}%` }}
                  className="absolute top-0 bottom-0 border-l border-zinc-700/60 pl-1 text-[9px] font-mono text-zinc-500 flex items-center pointer-events-none"
                >
                  {t}s
                </div>
              ))}

              {/* Markers */}
              {(config.markers || []).map((m) => (
                <button
                  key={m.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(m.time);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onRemoveMarker(m.id);
                  }}
                  title={`${m.label} (${m.time}s) — Right-click to remove`}
                  style={{ left: `${(m.time / totalDuration) * 100}%` }}
                  className="absolute top-0.5 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-amber-400 border border-black shadow"
                />
              ))}

              {/* Keyframe Diamonds */}
              {(config.keyframes || []).map((kf) => (
                <button
                  key={kf.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(kf.time);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onRemoveKeyframe(kf.id);
                  }}
                  title={`Keyframe ${kf.property}=${kf.value} @ ${kf.time}s — Right-click to remove`}
                  style={{ left: `${(kf.time / totalDuration) * 100}%` }}
                  className="absolute bottom-0.5 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-violet-400 border border-white"
                />
              ))}
            </div>
          </div>

          {/* Tracks */}
          <div className="editor-timeline-tracks relative space-y-1.5" ref={tracksContainerRef}>
            {/* Playhead vertical line across all tracks */}
            <div
              style={{ left: `calc(54px + (100% - 54px) * ${playheadPct / 100})` }}
              className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-20 pointer-events-none shadow-[0_0_8px_#f43f5e]"
            />

            {(['overlay', 'video', 'video2', 'audio'] as const).map((trackName) => {
              const trackItems = config.items.filter((i) => i.track === trackName);
              const acceptAttr =
                trackName === 'video' || trackName === 'video2'
                  ? 'video/*'
                  : trackName === 'audio'
                    ? 'audio/*'
                    : 'image/*,video/*';
              const trackLabel =
                trackName === 'overlay'
                  ? 'Captions'
                  : trackName === 'video'
                    ? 'Video 1'
                    : trackName === 'video2'
                      ? 'Video 2'
                      : 'Audio';
              return (
                <div
                  key={trackName}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) onAddTrackMedia(trackName, file);
                  }}
                  className={`editor-timeline-track editor-timeline-track--${trackName === 'video2' ? 'video' : trackName} flex items-center gap-2 h-10`}
                >
                  <div className="editor-timeline-track-label w-24 flex items-center justify-between gap-1 shrink-0">
                    <span className="text-[10px] font-semibold uppercase text-zinc-500 truncate">
                      {trackLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      {trackName === 'video' && (
                        <button
                          type="button"
                          onClick={onToggleVideoMute}
                          title={videoMuted ? 'Unmute Video Audio' : 'Mute Video Audio'}
                          className={`w-5 h-5 rounded border flex items-center justify-center transition ${
                            videoMuted
                              ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                              : 'bg-[#181826] border-[#2a2a3f] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {videoMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        </button>
                      )}
                      {trackName === 'audio' && (
                        <button
                          type="button"
                          onClick={onToggleAudioTrackMute}
                          title={audioTrackMuted ? 'Unmute Audio Track' : 'Mute Audio Track'}
                          className={`w-5 h-5 rounded border flex items-center justify-center transition ${
                            audioTrackMuted
                              ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                              : 'bg-[#181826] border-[#2a2a3f] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {audioTrackMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        </button>
                      )}
                      <label
                        title={`Add ${trackName} file`}
                        className="w-5 h-5 rounded bg-[#181826] hover:bg-violet-600 border border-[#2a2a3f] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <input
                          type="file"
                          accept={acceptAttr}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onAddTrackMedia(trackName, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="editor-timeline-lane flex-1 h-9 rounded-lg bg-[#13131d] border border-[#1f1f2e] relative overflow-hidden">
                    {trackItems.map((item) => {
                      const leftPct = (item.startTime / Math.max(1, totalDuration)) * 100;
                      const widthPct = Math.max(
                        3,
                        (item.duration / Math.max(1, totalDuration)) * 100
                      );
                      const isSelected = item.id === selectedItemId;
                      const waveSrc =
                        item.type === 'video' || item.type === 'audio'
                          ? item.src || projectVideoUrl
                          : undefined;

                      return (
                        <div
                          key={item.id}
                          onMouseDown={(e) => startDragItem(e, item, 'move')}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`group absolute top-1 bottom-1 rounded-md px-2.5 flex items-center text-[11px] font-medium truncate transition overflow-hidden ${
                            razorMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                          } ${
                            isSelected
                              ? 'bg-violet-600/80 text-white ring-2 ring-cyan-400'
                              : trackName === 'video'
                                ? 'bg-indigo-500/30 text-indigo-100 border border-indigo-400/40'
                                : trackName === 'video2'
                                  ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-400/40'
                                  : trackName === 'overlay'
                                    ? 'bg-amber-500/30 text-amber-100 border border-amber-400/40'
                                    : 'bg-emerald-500/30 text-emerald-100 border border-emerald-400/40'
                          }`}
                        >
                          {waveSrc && (
                            <TimelineWaveform
                              src={waveSrc}
                              color={
                                trackName === 'audio'
                                  ? 'rgba(52, 211, 153, 0.5)'
                                  : 'rgba(34, 211, 238, 0.35)'
                              }
                            />
                          )}

                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => startDragItem(e, item, 'trim-left')}
                            className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/30 opacity-0 group-hover:opacity-100 cursor-ew-resize z-10"
                          />

                          <span className="relative z-10 truncate">
                            {item.label}
                            {item.type === 'video' && (
                              <span className="ml-1.5 text-[10px] opacity-80 font-mono">
                                ({item.trimStart.toFixed(1)}s–{item.trimEnd.toFixed(1)}s)
                              </span>
                            )}
                          </span>

                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => startDragItem(e, item, 'trim-right')}
                            className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/30 opacity-0 group-hover:opacity-100 cursor-ew-resize z-10"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
