import React from 'react';
import {
  Film,
  Move,
  Palette,
  Maximize2,
  Captions,
  Volume2,
  Download,
  ArrowDown,
} from 'lucide-react';
import type { EditConfig } from '../../types';
import {
  DEFAULT_AUDIO_EFFECTS,
  DEFAULT_MOTION,
  DEFAULT_VIDEO_EFFECTS,
} from '../../store/editorStore';

interface VideoGraphPanelProps {
  config: EditConfig;
  onSelectNode: (tab: 'motion' | 'color' | 'captions' | 'audio' | 'format') => void;
}

export const VideoGraphPanel: React.FC<VideoGraphPanelProps> = ({ config, onSelectNode }) => {
  const fx = config.videoEffects || DEFAULT_VIDEO_EFFECTS;
  const mot = config.motion || DEFAULT_MOTION;
  const afx = config.audioEffects || DEFAULT_AUDIO_EFFECTS;

  const nodes: Array<{
    id: string;
    title: string;
    badge: string;
    active: boolean;
    icon: React.FC<{ className?: string }>;
    target?: 'motion' | 'color' | 'captions' | 'audio' | 'format';
    accent: string;
  }> = [
    {
      id: 'source',
      title: '1. Source Decode',
      badge: `${config.items.filter((i) => i.type === 'video').length} video clip(s)`,
      active: true,
      icon: Film,
      accent: 'border-zinc-700 text-zinc-300',
    },
    {
      id: 'motion',
      title: '2. Motion & Transform',
      badge: `${mot.preset !== 'none' ? mot.preset.replace('_', ' ') : 'Static'} • ${mot.scale.toFixed(2)}x • ${mot.rotation}°`,
      active: mot.preset !== 'none' || mot.scale !== 1 || mot.rotation !== 0 || mot.opacity < 1,
      icon: Move,
      target: 'motion',
      accent: 'border-cyan-500/40 text-cyan-300',
    },
    {
      id: 'color',
      title: '3. Color Grade & LUT',
      badge: `${fx.preset} • C:${fx.contrast.toFixed(1)} S:${fx.saturation.toFixed(1)}`,
      active: fx.preset !== 'natural' || fx.brightness !== 0 || fx.contrast !== 1 || fx.saturation !== 1 || fx.blur > 0 || fx.vignette > 0,
      icon: Palette,
      target: 'color',
      accent: 'border-amber-500/40 text-amber-300',
    },
    {
      id: 'crop',
      title: '4. Aspect & Framing',
      badge: `${config.aspectRatio} • ${config.cropMode.replace('_', ' ')}`,
      active: true,
      icon: Maximize2,
      target: 'format',
      accent: 'border-violet-500/40 text-violet-300',
    },
    {
      id: 'captions',
      title: '5. Captions & Overlays',
      badge: `${config.captionStyle.enabled ? config.captionStyle.template : 'Off'} • ${config.items.filter((i) => i.type === 'text').length} overlays`,
      active: config.captionStyle.enabled,
      icon: Captions,
      target: 'captions',
      accent: 'border-pink-500/40 text-pink-300',
    },
    {
      id: 'audio',
      title: '6. Audio EQ & Mix',
      badge: afx.muted
        ? 'Muted'
        : `${afx.eqPreset.replace('_', ' ')} • ${Math.round(config.masterVolume * 100)}% • ${config.playbackSpeed}x`,
      active: !afx.muted,
      icon: Volume2,
      target: 'audio',
      accent: 'border-emerald-500/40 text-emerald-300',
    },
    {
      id: 'export',
      title: '7. FFmpeg Render Out',
      badge: `H.264 MP4 • ${config.quality}`,
      active: true,
      icon: Download,
      accent: 'border-indigo-500/50 text-indigo-300',
    },
  ];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-white">Live Video & Audio Graph</span>
        <span className="text-[10px] text-zinc-500">Click node to edit</span>
      </div>
      {nodes.map((node, idx) => (
        <React.Fragment key={node.id}>
          <button
            type="button"
            onClick={() => node.target && onSelectNode(node.target)}
            className={`w-full p-2.5 rounded-xl bg-[#13131e] border text-left transition flex items-center justify-between gap-2 ${
              node.active ? node.accent : 'border-[#222234] text-zinc-400'
            } ${node.target ? 'hover:bg-[#1a1a2a] cursor-pointer' : 'cursor-default'}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#0b0b12] flex items-center justify-center shrink-0">
                <node.icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{node.title}</p>
                <p className="text-[10px] text-zinc-400 font-mono truncate">{node.badge}</p>
              </div>
            </div>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                node.active ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-zinc-600'
              }`}
            />
          </button>
          {idx < nodes.length - 1 && (
            <div className="flex justify-center">
              <ArrowDown className="w-3 h-3 text-zinc-600" />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
