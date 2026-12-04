import React, { useMemo, useState } from 'react';
import { ShieldCheck, Zap, Sparkles, CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import type { EditConfig } from '../../types';

interface RetentionAuditPanelProps {
  config: EditConfig;
  silenceBoundaries: number[];
  onInsertHook: () => void;
  onAddZoomPunch: () => void;
  onTightenDeadAir: () => number;
  onEnableCaptions: () => void;
  onJumpToTime: (t: number) => void;
  onAddBrollMarker: (time: number, keyword: string) => void;
}

const BROLL_KEYWORDS = [
  'money', 'coding', 'city', 'brain', 'camera', 'work', 'time', 'people',
  'story', 'music', 'idea', 'job', 'book', 'write', 'spider', 'phone',
  'creator', 'video', 'system', 'team', 'world', 'success', 'mistake',
];

export const RetentionAuditPanel: React.FC<RetentionAuditPanelProps> = ({
  config,
  silenceBoundaries,
  onInsertHook,
  onAddZoomPunch,
  onTightenDeadAir,
  onEnableCaptions,
  onJumpToTime,
  onAddBrollMarker,
}) => {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const hasHookOverlay = config.items.some(
    (i) => i.type === 'text' && i.startTime <= 2.5
  );
  const hasMotion =
    (config.motion?.preset && config.motion.preset !== 'none') ||
    (config.keyframes?.length || 0) > 0 ||
    config.items.some((i) => i.type === 'image');
  const hasCaptions = config.captionStyle.enabled && config.captions.length > 0;
  const primary = config.items.find((i) => i.type === 'video');
  const silenceCount = primary
    ? silenceBoundaries.filter((s) => s > primary.trimStart + 0.5 && s < primary.trimEnd - 0.5).length
    : 0;

  const auditScore =
    50 +
    (hasHookOverlay ? 15 : 0) +
    (hasMotion ? 15 : 0) +
    (hasCaptions ? 15 : 0) +
    (silenceCount <= 1 ? 5 : 0);

  const brollSuggestions = useMemo(() => {
    const trimStart = primary?.trimStart || 0;
    const found: Array<{ time: number; keyword: string; context: string }> = [];
    for (const seg of config.captions) {
      const lower = seg.text.toLowerCase();
      const kw = BROLL_KEYWORDS.find((k) => lower.includes(k));
      if (kw) {
        const relTime = Math.max(0, Number((seg.start - trimStart).toFixed(1)));
        found.push({
          time: relTime,
          keyword: kw,
          context: seg.text.slice(0, 55),
        });
      }
      if (found.length >= 5) break;
    }
    return found;
  }, [config.captions, primary?.trimStart]);

  return (
    <div className="space-y-4">
      {/* Audit Score Header */}
      <div className="p-3 rounded-xl bg-[#131320] border border-violet-500/30 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Retention & Hook Audit
          </span>
          <p className="text-[10px] text-zinc-400 mt-0.5">
            Diagnostic check with 1-click retention fixes
          </p>
        </div>
        <span className="text-lg font-extrabold font-mono text-emerald-300">
          {auditScore}/100
        </span>
      </div>

      {savedNotice && (
        <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300">
          {savedNotice}
        </div>
      )}

      {/* 1-Click Diagnostic Fixes */}
      <div className="space-y-2">
        <div className="p-2.5 rounded-xl bg-[#141420] border border-[#242436] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white flex items-center gap-1.5">
              {hasHookOverlay ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
              0–3s Opening Hook Banner
            </span>
          </div>
          {!hasHookOverlay && (
            <button
              onClick={onInsertHook}
              className="w-full py-1.5 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/40 text-[11px] font-semibold text-violet-200"
            >
              + 1-Click Fix: Insert Hook Banner
            </button>
          )}
        </div>

        <div className="p-2.5 rounded-xl bg-[#141420] border border-[#242436] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white flex items-center gap-1.5">
              {hasMotion ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
              Visual Movement / Zoom Punch
            </span>
          </div>
          {!hasMotion && (
            <button
              onClick={onAddZoomPunch}
              className="w-full py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200"
            >
              + 1-Click Fix: Add Ken Burns Zoom
            </button>
          )}
        </div>

        <div className="p-2.5 rounded-xl bg-[#141420] border border-[#242436] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Dead-Air & Pause Tightener
            </span>
            <span className="text-[10px] font-mono text-zinc-400">{silenceCount} pauses</span>
          </div>
          <button
            onClick={() => {
              const saved = onTightenDeadAir();
              setSavedNotice(`Tightened clip pacing! Trimmed ${saved}s of dead air.`);
            }}
            className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-[11px] font-semibold text-amber-200"
          >
            1-Click Tighten Dead Air
          </button>
        </div>

        {!hasCaptions && (
          <div className="p-2.5 rounded-xl bg-[#141420] border border-[#242436] space-y-1.5">
            <span className="text-xs font-medium text-white flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              Captions Disabled
            </span>
            <button
              onClick={onEnableCaptions}
              className="w-full py-1.5 rounded-lg bg-pink-500/20 border border-pink-500/40 text-[11px] font-semibold text-pink-200"
            >
              + Enable Hormozi Captions
            </button>
          </div>
        )}
      </div>

      {/* Auto B-Roll Keyword Suggester */}
      <div className="pt-3 border-t border-[#1f1f2e] space-y-2">
        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          Auto B-Roll Cutaway Moments
        </span>
        {brollSuggestions.length === 0 ? (
          <p className="text-[11px] text-zinc-500">
            No visual B-Roll keywords detected in current transcript.
          </p>
        ) : (
          <div className="space-y-1.5">
            {brollSuggestions.map((item, idx) => (
              <div
                key={idx}
                className="p-2 rounded-lg bg-[#141420] border border-[#242436] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-cyan-300">{item.time}s</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 font-semibold uppercase">
                      {item.keyword}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 truncate mt-0.5">{item.context}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onJumpToTime(item.time)}
                    className="px-2 py-1 rounded bg-[#1d1d2d] text-[10px] text-zinc-200 hover:text-white"
                  >
                    Go
                  </button>
                  <button
                    onClick={() => onAddBrollMarker(item.time, `B-Roll: ${item.keyword}`)}
                    title="Pin B-Roll Marker on Timeline"
                    className="p-1 rounded bg-amber-500/20 text-amber-300"
                  >
                    <MapPin className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
