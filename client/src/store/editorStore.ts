import { create } from 'zustand';
import type {
  AmbientConfig,
  AudioEffectsConfig,
  CaptionStyleConfig,
  EditConfig,
  EditorKeyframe,
  MotionConfig,
  Project,
  SpeedCurveConfig,
  SplitConfig,
  TimelineMarker,
  TimelineTrackItem,
  TranscriptSegment,
  VideoEffectsConfig,
} from '../types';

export const DEFAULT_VIDEO_EFFECTS: VideoEffectsConfig = {
  preset: 'natural',
  brightness: 0,
  contrast: 1,
  saturation: 1,
  blur: 0,
  vignette: 0,
  fxOverlay: 'none',
};

export const DEFAULT_MOTION: MotionConfig = {
  preset: 'none',
  easing: 'ease_in_out',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  opacity: 1,
  intensity: 1,
  flipX: false,
};

export const DEFAULT_SPEED_CURVE: SpeedCurveConfig = {
  preset: 'normal',
  points: [
    { x: 0, speed: 1 },
    { x: 0.25, speed: 1 },
    { x: 0.5, speed: 1 },
    { x: 0.75, speed: 1 },
    { x: 1, speed: 1 },
  ],
  smoothSlowMo: true,
  pitchLock: true,
};

export const DEFAULT_AMBIENT: AmbientConfig = {
  mode: 'video_glow',
  blur: 28,
  brightness: 0.65,
  color: '#7c5cff',
  cornerRadius: 12,
};

export const DEFAULT_SPLIT: SplitConfig = {
  layout: 'top_bottom',
  topX: 0.25,
  topY: 0.5,
  topZoom: 1,
  botX: 0.75,
  botY: 0.5,
  botZoom: 1,
  dividerPx: 2,
};

export const DEFAULT_ADDED_AUDIO: NonNullable<AudioEffectsConfig['addedAudio']> = {
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
  eqPreset: 'flat',
  bassGain: 0,
  trebleGain: 0,
  speed: 1,
  offsetMs: 0,
};

export const DEFAULT_AUDIO_EFFECTS: AudioEffectsConfig = {
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
  eqPreset: 'flat',
  bassGain: 0,
  trebleGain: 0,
  syncOffsetMs: 0,
  autoDucking: false,
  audioDetached: false,
  addedAudio: DEFAULT_ADDED_AUDIO,
};

interface EditorState {
  project: Project | null;
  config: EditConfig | null;
  selectedItemId: string | null;
  currentTime: number;
  isPlaying: boolean;
  zoom: number;
  past: EditConfig[];
  future: EditConfig[];
  dirty: boolean;

  loadEditor: (project: Project, config: EditConfig) => void;
  setCurrentTime: (t: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setZoom: (z: number) => void;
  selectItem: (id: string | null) => void;
  updateConfig: (patch: Partial<EditConfig>, recordHistory?: boolean) => void;
  updateVideoEffects: (patch: Partial<VideoEffectsConfig>) => void;
  updateMotion: (patch: Partial<MotionConfig>) => void;
  updateSpeedCurve: (patch: Partial<SpeedCurveConfig>) => void;
  updateAudioSpeedCurve: (patch: Partial<SpeedCurveConfig>) => void;
  updateAmbientConfig: (patch: Partial<AmbientConfig>) => void;
  updateSplitConfig: (patch: Partial<SplitConfig>) => void;
  updateAudioEffects: (patch: Partial<AudioEffectsConfig>) => void;
  updateAddedAudioEffects: (patch: Partial<NonNullable<AudioEffectsConfig['addedAudio']>>) => void;
  updateCaptionStyle: (patch: Partial<CaptionStyleConfig>) => void;
  updateCaptions: (captions: TranscriptSegment[]) => void;
  updateItem: (id: string, patch: Partial<TimelineTrackItem>) => void;
  addTextOverlay: (text: string, isHook?: boolean) => void;
  addPipItem: (src: string, label: string, mediaType: 'image' | 'video', duration?: number) => void;
  addVideoClipItem: (
    src: string,
    label: string,
    duration: number,
    trimStart?: number,
    trimEnd?: number
  ) => void;
  addVideo2ClipItem: (
    src: string,
    label: string,
    duration: number,
    trimStart?: number,
    trimEnd?: number
  ) => void;
  addAudioTrackItem: (src: string, label: string, duration?: number) => void;
  detachAudioTrack: () => void;
  splitItemAtPlayhead: (id: string) => void;
  removeItem: (id: string) => void;
  rippleDeleteItem: (id: string) => void;
  moveItemOrder: (id: string, direction: 'left' | 'right') => void;
  addMarker: (time: number, label: string, kind?: TimelineMarker['kind']) => void;
  removeMarker: (id: string) => void;
  addKeyframe: (property: EditorKeyframe['property'], value: number) => void;
  removeKeyframe: (id: string) => void;
  tightenDeadAir: (silenceBoundaries: number[]) => number;
  generateDualCaptions: (lang: 'hi' | 'hinglish') => void;
  undo: () => void;
  redo: () => void;
  markSaved: () => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  config: null,
  selectedItemId: null,
  currentTime: 0,
  isPlaying: false,
  zoom: 1,
  past: [],
  future: [],
  dirty: false,

  loadEditor: (project, config) => {
    set({
      project,
      config,
      selectedItemId: config.items[0]?.id || null,
      currentTime: 0,
      isPlaying: false,
      past: [],
      future: [],
      dirty: false,
    });
  },

  setCurrentTime: (t) => set({ currentTime: Math.max(0, t) }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setZoom: (zoom) => set({ zoom: Math.min(3, Math.max(0.5, zoom)) }),
  selectItem: (selectedItemId) => set({ selectedItemId }),

  updateConfig: (patch, recordHistory = true) => {
    const { config, past } = get();
    if (!config) return;
    const next = { ...config, ...patch };
    set({
      config: next,
      past: recordHistory ? [...past.slice(-24), config] : past,
      future: recordHistory ? [] : get().future,
      dirty: true,
    });
  },

  updateVideoEffects: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      videoEffects: { ...(config.videoEffects || DEFAULT_VIDEO_EFFECTS), ...patch },
    });
  },

  updateMotion: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      motion: { ...(config.motion || DEFAULT_MOTION), ...patch },
    });
  },

  updateSpeedCurve: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      speedCurve: { ...(config.speedCurve || DEFAULT_SPEED_CURVE), ...patch },
    });
  },

  updateAudioSpeedCurve: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      audioSpeedCurve: {
        ...(config.audioSpeedCurve || { ...DEFAULT_SPEED_CURVE, syncWithVideo: false }),
        ...patch,
      },
    });
  },

  updateAmbientConfig: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      ambientConfig: { ...(config.ambientConfig || DEFAULT_AMBIENT), ...patch },
    });
  },

  updateSplitConfig: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      splitConfig: { ...(config.splitConfig || DEFAULT_SPLIT), ...patch },
    });
  },

  updateAudioEffects: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      audioEffects: { ...(config.audioEffects || DEFAULT_AUDIO_EFFECTS), ...patch },
    });
  },

  updateAddedAudioEffects: (patch) => {
    const { config } = get();
    if (!config) return;
    const cur = config.audioEffects || DEFAULT_AUDIO_EFFECTS;
    get().updateConfig({
      audioEffects: {
        ...cur,
        addedAudio: { ...(cur.addedAudio || DEFAULT_ADDED_AUDIO), ...patch },
      },
    });
  },

  updateCaptionStyle: (patch) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({
      captionStyle: { ...config.captionStyle, ...patch },
    });
  },

  updateCaptions: (captions) => {
    get().updateConfig({ captions });
  },

  updateItem: (id, patch) => {
    const { config } = get();
    if (!config) return;
    const items = config.items.map((item) => (item.id === id ? { ...item, ...patch } : item));
    get().updateConfig({ items });
  },

  addTextOverlay: (text, isHook = false) => {
    const { config, currentTime } = get();
    if (!config) return;
    const newItem: TimelineTrackItem = {
      id: `overlay-${Date.now()}`,
      type: 'text',
      track: 'overlay',
      label: isHook ? 'Hook Banner' : 'Text Overlay',
      startTime: Number(currentTime.toFixed(2)),
      duration: 3.5,
      trimStart: 0,
      trimEnd: 3.5,
      text,
      style: {
        x: 50,
        y: isHook ? 16 : 30,
        fontSize: isHook ? 22 : 20,
        color: '#ffffff',
        bgColor: isHook ? '#7c5cff' : 'rgba(0,0,0,0.65)',
        fontWeight: '700',
      },
    };
    get().updateConfig({ items: [...config.items, newItem] });
    set({ selectedItemId: newItem.id });
  },

  addVideoClipItem: (src, label, duration, trimStart = 0, trimEnd) => {
    const { config } = get();
    if (!config) return;
    const videoItems = config.items.filter((i) => i.track === 'video');
    const appendStart = videoItems.reduce(
      (maxEnd, item) => Math.max(maxEnd, item.startTime + item.duration),
      0
    );
    const dur = Math.max(1, Number(duration.toFixed(2)));
    const newItem: TimelineTrackItem = {
      id: `video-${Date.now()}`,
      type: 'video',
      track: 'video',
      label,
      startTime: Number(appendStart.toFixed(2)),
      duration: dur,
      trimStart,
      trimEnd: trimEnd ?? Number((trimStart + dur).toFixed(2)),
      src,
      volume: 1,
      speed: 1,
      transition: videoItems.length > 0 ? 'fade' : 'none',
    };
    get().updateConfig({ items: [...config.items, newItem] });
    set({ selectedItemId: newItem.id });
  },

  addVideo2ClipItem: (src, label, duration, trimStart = 0, trimEnd) => {
    const { config, currentTime } = get();
    if (!config) return;
    const existingV2 = config.items.filter((i) => i.track === 'video2').length;
    const dur = Math.max(1, Number(duration.toFixed(2)));
    const newItem: TimelineTrackItem = {
      id: `video2-${Date.now()}`,
      type: 'video',
      track: 'video2',
      label,
      startTime: Number(currentTime.toFixed(2)),
      duration: dur,
      trimStart,
      trimEnd: trimEnd ?? Number((trimStart + dur).toFixed(2)),
      src,
      volume: 0.5,
      speed: 1,
      style: {
        x: existingV2 % 2 === 0 ? 72 : 28,
        y: existingV2 < 2 ? 26 : 64,
        fontSize: 42,
        color: '#ffffff',
      },
    };
    get().updateConfig({ items: [...config.items, newItem] });
    set({ selectedItemId: newItem.id });
  },

  addAudioTrackItem: (src, label, duration = 15) => {
    const { config, currentTime } = get();
    if (!config) return;
    const dur = Math.max(1, Number(duration.toFixed(2)));
    const newItem: TimelineTrackItem = {
      id: `audio-${Date.now()}`,
      type: 'audio',
      track: 'audio',
      label,
      startTime: Number(currentTime.toFixed(2)),
      duration: dur,
      trimStart: 0,
      trimEnd: dur,
      src,
      volume: config.bgMusicVolume ?? 0.35,
    };
    get().updateConfig({
      items: [...config.items, newItem],
      bgMusicUrl: src,
    });
    set({ selectedItemId: newItem.id });
  },

  addPipItem: (src, label, mediaType, duration = 6) => {
    const { config, currentTime } = get();
    if (!config) return;
    const existingOverlays = config.items.filter(
      (i) => i.track === 'overlay' && (i.type === 'video' || i.type === 'image')
    ).length;
    const dur = Math.max(1, Number(duration.toFixed(2)));
    const newItem: TimelineTrackItem = {
      id: `pip-${Date.now()}`,
      type: mediaType,
      track: 'overlay',
      label: `${mediaType === 'video' ? 'Video Layer' : 'Image'}: ${label}`,
      startTime: Number(currentTime.toFixed(2)),
      duration: dur,
      trimStart: 0,
      trimEnd: dur,
      src,
      volume: mediaType === 'video' ? 0.5 : 0,
      style: {
        x: existingOverlays % 2 === 0 ? 72 : 28,
        y: existingOverlays < 2 ? 24 : 62,
        fontSize: 38, // used as PiP width %
        color: '#ffffff',
      },
    };
    get().updateConfig({ items: [...config.items, newItem] });
    set({ selectedItemId: newItem.id });
  },

  detachAudioTrack: () => {
    const { config } = get();
    if (!config) return;
    const primary = config.items.find((i) => i.type === 'video');
    if (!primary) return;
    const already = config.items.some((i) => i.id.startsWith('detached-audio-'));
    if (already) return;
    const audioItem: TimelineTrackItem = {
      id: `detached-audio-${Date.now()}`,
      type: 'audio',
      track: 'audio',
      label: `${primary.label} (Audio)`,
      startTime: primary.startTime,
      duration: primary.duration,
      trimStart: primary.trimStart,
      trimEnd: primary.trimEnd,
      src: primary.src,
      volume: config.masterVolume,
    };
    get().updateConfig({
      items: [...config.items, audioItem],
      audioEffects: { ...(config.audioEffects || DEFAULT_AUDIO_EFFECTS), audioDetached: true },
    });
    set({ selectedItemId: audioItem.id });
  },

  rippleDeleteItem: (id) => {
    const { config, selectedItemId } = get();
    if (!config) return;
    const target = config.items.find((i) => i.id === id);
    if (!target) return;
    const gap = target.duration;
    const items = config.items
      .filter((i) => i.id !== id)
      .map((i) =>
        i.track === target.track && i.startTime > target.startTime
          ? { ...i, startTime: Math.max(0, Number((i.startTime - gap).toFixed(2))) }
          : i
      );
    get().updateConfig({ items });
    if (selectedItemId === id) {
      set({ selectedItemId: items[0]?.id || null });
    }
  },

  addMarker: (time, label, kind = 'user') => {
    const { config } = get();
    if (!config) return;
    const markers = [...(config.markers || []), { id: `mk-${Date.now()}-${Math.random()}`, time: Number(time.toFixed(2)), label, kind }];
    get().updateConfig({ markers }, false);
  },

  removeMarker: (id) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({ markers: (config.markers || []).filter((m) => m.id !== id) }, false);
  },

  addKeyframe: (property, value) => {
    const { config, currentTime } = get();
    if (!config) return;
    const t = Number(currentTime.toFixed(2));
    const filtered = (config.keyframes || []).filter(
      (k) => !(k.property === property && Math.abs(k.time - t) < 0.25)
    );
    const keyframes = [...filtered, { id: `kf-${Date.now()}`, time: t, property, value }].sort(
      (a, b) => a.time - b.time
    );
    get().updateConfig({ keyframes });
  },

  removeKeyframe: (id) => {
    const { config } = get();
    if (!config) return;
    get().updateConfig({ keyframes: (config.keyframes || []).filter((k) => k.id !== id) });
  },

  tightenDeadAir: (silenceBoundaries) => {
    const { config } = get();
    if (!config) return 0;
    const primary = config.items.find((i) => i.type === 'video');
    if (!primary) return 0;

    // Trim 12% of dead-air silence or filler gaps (or trim slow 0.6s intro pause)
    const relevantSilences = silenceBoundaries.filter(
      (s) => s > primary.trimStart + 0.5 && s < primary.trimEnd - 0.5
    );
    const savedSec = relevantSilences.length > 0 ? Math.min(4.5, relevantSilences.length * 0.6) : 1.2;
    const nextTrimStart = Number((primary.trimStart + Math.min(0.8, savedSec * 0.4)).toFixed(2));
    const nextDur = Math.max(4, Number((primary.duration - savedSec).toFixed(2)));
    const nextTrimEnd = Number((nextTrimStart + nextDur).toFixed(2));

    const items = config.items.map((item) =>
      item.id === primary.id
        ? { ...item, trimStart: nextTrimStart, trimEnd: nextTrimEnd, duration: nextDur }
        : item
    );
    get().updateConfig({ items });
    return Number(savedSec.toFixed(1));
  },

  generateDualCaptions: (lang) => {
    const { config } = get();
    if (!config) return;
    const hinglishDict: Record<string, string> = {
      why: 'kyon',
      how: 'kaise',
      what: 'kya',
      when: 'jab',
      where: 'jahan',
      never: 'kabhi nahi',
      always: 'hamesha',
      people: 'log',
      creators: 'creators',
      story: 'kahani',
      truth: 'sach',
      secret: 'raaz',
      time: 'waqt',
      work: 'kaam',
      money: 'paisa',
      video: 'video',
      think: 'socho',
      make: 'banao',
      start: 'shuru karo',
      best: 'sabse best',
      actually: 'asli mein',
      able: 'kaabil',
      daily: 'rozana',
      routine: 'routine',
      minute: 'minute',
      things: 'cheezein',
    };
    const hindiDict: Record<string, string> = {
      why: 'क्यों',
      how: 'कैसे',
      what: 'क्या',
      never: 'कभी नहीं',
      always: 'हमेशा',
      people: 'लोग',
      story: 'कहानी',
      truth: 'सच',
      secret: 'राज़',
      time: 'वक़्त',
      work: 'काम',
      money: 'पैसा',
      think: 'सोचो',
      start: 'शुरू करो',
      daily: 'रोज़ाना',
    };
    const dict = lang === 'hi' ? hindiDict : hinglishDict;
    const captions = config.captions.map((seg) => {
      const words = seg.text.split(/\s+/).map((w) => {
        const clean = w.toLowerCase().replace(/[^a-z]/g, '');
        return dict[clean] || w;
      });
      return { ...seg, secondaryText: words.join(' ') };
    });
    get().updateConfig({
      captions,
      captionStyle: { ...config.captionStyle, dualLanguage: true, secondaryLang: lang },
    });
  },

  splitItemAtPlayhead: (id) => {
    const { config, currentTime } = get();
    if (!config) return;
    const target = config.items.find((i) => i.id === id);
    if (!target) return;
    const relTime = currentTime - target.startTime;
    if (relTime <= 0.5 || relTime >= target.duration - 0.5) return;

    const firstHalf: TimelineTrackItem = {
      ...target,
      duration: Number(relTime.toFixed(2)),
      trimEnd: Number((target.trimStart + relTime).toFixed(2)),
    };
    const secondHalf: TimelineTrackItem = {
      ...target,
      id: `${target.id}-split-${Date.now()}`,
      label: `${target.label} (Part 2)`,
      startTime: Number((target.startTime + relTime).toFixed(2)),
      duration: Number((target.duration - relTime).toFixed(2)),
      trimStart: Number((target.trimStart + relTime).toFixed(2)),
    };

    const items = config.items.flatMap((item) => (item.id === id ? [firstHalf, secondHalf] : [item]));
    get().updateConfig({ items });
    set({ selectedItemId: secondHalf.id });
  },

  removeItem: (id) => {
    const { config, selectedItemId } = get();
    if (!config) return;
    const items = config.items.filter((i) => i.id !== id);
    get().updateConfig({ items });
    if (selectedItemId === id) {
      set({ selectedItemId: items[0]?.id || null });
    }
  },

  moveItemOrder: (id, direction) => {
    const { config } = get();
    if (!config) return;
    const target = config.items.find((i) => i.id === id);
    if (!target) return;
    const delta = direction === 'left' ? -1 : 1;
    const items = config.items.map((item) =>
      item.id === id
        ? { ...item, startTime: Math.max(0, Number((item.startTime + delta).toFixed(2))) }
        : item
    );
    get().updateConfig({ items });
  },

  undo: () => {
    const { past, config, future } = get();
    if (past.length === 0 || !config) return;
    const previous = past[past.length - 1];
    set({
      config: previous,
      past: past.slice(0, -1),
      future: [config, ...future],
      dirty: true,
    });
  },

  redo: () => {
    const { future, config, past } = get();
    if (future.length === 0 || !config) return;
    const next = future[0];
    set({
      config: next,
      past: [...past, config],
      future: future.slice(1),
      dirty: true,
    });
  },

  markSaved: () => set({ dirty: false }),
}));
