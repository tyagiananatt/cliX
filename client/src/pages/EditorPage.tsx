import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Play,
  Pause,
  Undo2,
  Redo2,
  Save,
  Download,
  Scissors,
  Type,
  Captions,
  Music,
  Sparkles,
  Trash2,
  CalendarClock,
  Loader2,
  Sliders,
  Eye,
  Move,
  Palette,
  Workflow,
  RotateCcw,
  VolumeX,
  Volume2,
  SplitSquareHorizontal,
  ImagePlus,
  Gauge,
  FlipHorizontal,
  Snowflake,
  ShieldCheck,
  BookmarkCheck,
} from 'lucide-react';
import { apiFetch, uploadFileWithProgress } from '../services/api';
import { toast } from '../store/toastStore';
import {
  DEFAULT_ADDED_AUDIO,
  DEFAULT_AMBIENT,
  DEFAULT_AUDIO_EFFECTS,
  DEFAULT_MOTION,
  DEFAULT_SPEED_CURVE,
  DEFAULT_SPLIT,
  DEFAULT_VIDEO_EFFECTS,
  useEditorStore,
} from '../store/editorStore';
import { VideoGraphPanel } from '../components/editor/VideoGraphPanel';
import { AudioSpectrumMeter } from '../components/editor/AudioSpectrumMeter';
import { InteractiveTimeline } from '../components/editor/InteractiveTimeline';
import { SpeedCurveEditor, sampleSpeedCurve } from '../components/editor/SpeedCurveEditor';
import { MotionEasingGraph, applyEasing } from '../components/editor/MotionEasingGraph';
import { RetentionAuditPanel } from '../components/editor/RetentionAuditPanel';
import { SyncedOverlayVideo } from '../components/editor/SyncedOverlayVideo';
import {
  analyzeAudioPeaksToCurve,
  buildMomentPunchCurve,
  buildSceneReactiveAudioCurve,
} from '../utils/reactiveVelocity';
import type {
  AudioEffectsConfig,
  CaptionStyleConfig,
  Clip,
  EditConfig,
  Job,
  MotionConfig,
  PlatformTarget,
  Project,
  VideoEffectsConfig,
} from '../types';

type LeftTab =
  | 'clips'
  | 'audit'
  | 'motion'
  | 'speed'
  | 'color'
  | 'captions'
  | 'audio'
  | 'graph'
  | 'text'
  | 'metadata';

const COLOR_PRESETS: Array<{
  id: VideoEffectsConfig['preset'];
  label: string;
  patch: Partial<VideoEffectsConfig>;
}> = [
  { id: 'natural', label: 'Natural', patch: { brightness: 0, contrast: 1, saturation: 1, blur: 0, vignette: 0 } },
  { id: 'cinematic', label: 'Cinematic', patch: { brightness: -0.04, contrast: 1.22, saturation: 1.15, blur: 0, vignette: 0.45 } },
  { id: 'noir', label: 'Moody Noir', patch: { brightness: -0.05, contrast: 1.35, saturation: 0.15, blur: 0, vignette: 0.65 } },
  { id: 'vibrant', label: 'Vibrant Pop', patch: { brightness: 0.05, contrast: 1.15, saturation: 1.55, blur: 0, vignette: 0.1 } },
  { id: 'warm', label: 'Warm Golden', patch: { brightness: 0.04, contrast: 1.08, saturation: 1.3, blur: 0, vignette: 0.25 } },
  { id: 'retro', label: 'Retro VHS', patch: { brightness: 0.02, contrast: 0.92, saturation: 0.78, blur: 0.5, vignette: 0.5 } },
];

const EQ_PRESETS: Array<{
  id: AudioEffectsConfig['eqPreset'];
  label: string;
  bass: number;
  treble: number;
}> = [
  { id: 'flat', label: 'Flat', bass: 0, treble: 0 },
  { id: 'voice_boost', label: 'Voice Boost', bass: -2, treble: 5 },
  { id: 'bass_boost', label: 'Bass Boost', bass: 7, treble: 0 },
  { id: 'crisp_treble', label: 'Crisp Treble', bass: 0, treble: 7 },
  { id: 'warm_lofi', label: 'Warm Lo-Fi', bass: 4, treble: -5 },
];

const CAPTION_TEMPLATES: Array<{
  id: CaptionStyleConfig['template'];
  label: string;
  patch: Partial<CaptionStyleConfig>;
}> = [
  {
    id: 'hormozi',
    label: 'Hormozi Bold',
    patch: { color: '#FFFFFF', highlightColor: '#FACC15', bgColor: 'rgba(0,0,0,0.65)', fontSize: 28, animation: 'word-pop' },
  },
  {
    id: 'minimal',
    label: 'Minimal Clean',
    patch: { color: '#F4F4F5', highlightColor: '#38BDF8', bgColor: 'transparent', fontSize: 22, animation: 'fade' },
  },
  {
    id: 'neon',
    label: 'Cyber Neon',
    patch: { color: '#E0E7FF', highlightColor: '#22D3EE', bgColor: 'rgba(15,23,42,0.8)', fontSize: 26, animation: 'karaoke' },
  },
  {
    id: 'podcast',
    label: 'Podcast Box',
    patch: { color: '#FFFFFF', highlightColor: '#A78BFA', bgColor: 'rgba(124,92,255,0.85)', fontSize: 24, animation: 'word-pop' },
  },
];

export const EditorPage: React.FC = () => {
  const { projectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const {
    project,
    config,
    selectedItemId,
    currentTime,
    isPlaying,
    zoom,
    past,
    future,
    dirty,
    loadEditor,
    setCurrentTime,
    setIsPlaying,
    setZoom,
    selectItem,
    updateConfig,
    updateVideoEffects,
    updateMotion,
    updateSpeedCurve,
    updateAudioSpeedCurve,
    updateAmbientConfig,
    updateSplitConfig,
    updateAudioEffects,
    updateAddedAudioEffects,
    updateCaptionStyle,
    updateCaptions,
    updateItem,
    addTextOverlay,
    addPipItem,
    addVideoClipItem,
    addVideo2ClipItem,
    addAudioTrackItem,
    detachAudioTrack,
    splitItemAtPlayhead,
    removeItem,
    rippleDeleteItem,
    addMarker,
    removeMarker,
    addKeyframe,
    removeKeyframe,
    tightenDeadAir,
    generateDualCaptions,
    undo,
    redo,
    markSaved,
  } = useEditorStore();

  const [leftTab, setLeftTab] = useState<LeftTab>('captions');
  const [projectClips, setProjectClips] = useState<Clip[]>([]);
  const [showSafeArea, setShowSafeArea] = useState(true);
  const [compareMode, setCompareMode] = useState(false);
  const [comparePct, setComparePct] = useState(50);
  const compareVideoRef = useRef<HTMLVideoElement | null>(null);
  const ambientVideoRef = useRef<HTMLVideoElement | null>(null);
  const splitBottomVideoRef = useRef<HTMLVideoElement | null>(null);
  const trackAudioRef = useRef<HTMLAudioElement | null>(null);
  const [audioTrackMuted, setAudioTrackMuted] = useState(false);
  const [audioTarget, setAudioTarget] = useState<'video' | 'added'>('video');
  const [speedTarget, setSpeedTarget] = useState<'video' | 'audio'>('video');
  const [reactiveLoading, setReactiveLoading] = useState(false);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const [newOverlayText, setNewOverlayText] = useState('Wait for the ending...');
  const [saving, setSaving] = useState(false);
  const [markingReview, setMarkingReview] = useState(false);
  const [markedReview, setMarkedReview] = useState(false);
  const [exportJob, setExportJob] = useState<Job | null>(null);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [error, setError] = useState('');

  // Load project or latest project if /editor visited directly
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        let targetId = projectId;
        if (!targetId) {
          const list = await apiFetch<{ projects: Project[] }>('/projects');
          targetId = list.projects[0]?._id;
        }
        if (!targetId) return;
        const [res, clipsRes] = await Promise.all([
          apiFetch<{ project: Project; editConfig: EditConfig }>(`/editor/${targetId}`),
          apiFetch<{ clips: Clip[] }>(`/clips/project/${targetId}`).catch(() => ({ clips: [] })),
        ]);
        if (active) {
          loadEditor(res.project, res.editConfig);
          setProjectClips(clipsRes.clips || []);
          setExportedUrl(res.project.exportedUrl || null);
        }
      } catch (err) {
        if (active) setError((err as Error).message);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [projectId, loadEditor]);

  // Poll export job
  useEffect(() => {
    if (!exportJob || exportJob.status === 'completed' || exportJob.status === 'failed') return;
    const timer = setInterval(async () => {
      const res = await apiFetch<{ job: Job }>(`/jobs/${exportJob._id}`);
      setExportJob(res.job);
      if (res.job.status === 'completed') {
        clearInterval(timer);
        const url = (res.job.result?.exportedUrl as string) || null;
        if (url) setExportedUrl(url);
      } else if (res.job.status === 'failed') {
        clearInterval(timer);
        setError(res.job.error || 'Export failed');
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [exportJob]);

  const primaryVideoItem = useMemo(() => {
    const vids = config?.items.filter((i) => i.type === 'video') || [];
    return (
      vids.find((v) => currentTime >= v.startTime && currentTime <= v.startTime + v.duration) ||
      vids[0]
    );
  }, [config, currentTime]);

  const totalDuration = useMemo(() => {
    if (!config || config.items.length === 0) return project?.duration || 30;
    return Math.max(
      5,
      ...config.items.map((i) => i.startTime + i.duration)
    );
  }, [config, project]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      // If playback reached the end, restart from the beginning on Play
      if (currentTime >= totalDuration - 0.15 || videoRef.current.ended) {
        seekTimeline(0);
      } else if (primaryVideoItem) {
        const targetSourceTime =
          primaryVideoItem.trimStart + Math.max(0, currentTime - primaryVideoItem.startTime);
        if (Math.abs(videoRef.current.currentTime - targetSourceTime) > 0.5) {
          videoRef.current.currentTime = targetSourceTime;
        }
      }
      videoRef.current.playbackRate = config?.playbackSpeed || 1;
      videoRef.current.volume = config?.masterVolume ?? 1;
      void videoRef.current.play();
      if (compareVideoRef.current) {
        compareVideoRef.current.currentTime = videoRef.current.currentTime;
        compareVideoRef.current.playbackRate = videoRef.current.playbackRate;
        void compareVideoRef.current.play();
      }
      if (ambientVideoRef.current) {
        ambientVideoRef.current.currentTime = videoRef.current.currentTime;
        ambientVideoRef.current.playbackRate = videoRef.current.playbackRate;
        void ambientVideoRef.current.play();
      }
      if (splitBottomVideoRef.current) {
        splitBottomVideoRef.current.currentTime = videoRef.current.currentTime;
        splitBottomVideoRef.current.playbackRate = videoRef.current.playbackRate;
        void splitBottomVideoRef.current.play();
      }
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      compareVideoRef.current?.pause();
      ambientVideoRef.current?.pause();
      splitBottomVideoRef.current?.pause();
      setIsPlaying(false);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !config) return;
    const rawTime = videoRef.current.currentTime;
    const activeVid = primaryVideoItem;
    const relTime = activeVid
      ? activeVid.startTime + Math.max(0, rawTime - activeVid.trimStart)
      : rawTime;
    setCurrentTime(relTime);

    const videoItems = config.items
      .filter((i) => i.type === 'video')
      .sort((a, b) => a.startTime - b.startTime);
    const lastEnd = videoItems.reduce((m, v) => Math.max(m, v.startTime + v.duration), 0);

    if (activeVid && relTime >= activeVid.startTime + activeVid.duration - 0.08) {
      const nextVid = videoItems.find((v) => v.startTime >= activeVid.startTime + activeVid.duration - 0.1 && v.id !== activeVid.id);
      if (nextVid) {
        setCurrentTime(nextVid.startTime);
        if (nextVid.src && videoRef.current.getAttribute('src') !== nextVid.src) {
          videoRef.current.src = nextVid.src;
        }
        videoRef.current.currentTime = nextVid.trimStart;
        void videoRef.current.play();
      } else if (relTime >= lastEnd) {
        videoRef.current.pause();
        compareVideoRef.current?.pause();
        ambientVideoRef.current?.pause();
        splitBottomVideoRef.current?.pause();
        setIsPlaying(false);
      }
    }
  };

  // Smooth ~60fps playhead sync while playing so word-by-word captions highlight live with voice
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (videoRef.current && primaryVideoItem && !videoRef.current.paused) {
        const rel =
          primaryVideoItem.startTime +
          Math.max(0, videoRef.current.currentTime - primaryVideoItem.trimStart);
        setCurrentTime(rel);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, primaryVideoItem]);

  const seekTimeline = (relSeconds: number) => {
    setCurrentTime(relSeconds);
    const videoItems = config?.items.filter((i) => i.type === 'video') || [];
    const targetVid =
      videoItems.find((v) => relSeconds >= v.startTime && relSeconds <= v.startTime + v.duration) ||
      videoItems[0];
    const abs = targetVid
      ? targetVid.trimStart + Math.max(0, relSeconds - targetVid.startTime)
      : relSeconds;
    if (videoRef.current) {
      if (targetVid?.src && videoRef.current.getAttribute('src') !== targetVid.src) {
        videoRef.current.src = targetVid.src;
      }
      videoRef.current.currentTime = abs;
    }
    if (compareVideoRef.current) {
      compareVideoRef.current.currentTime = abs;
    }
    if (ambientVideoRef.current) {
      ambientVideoRef.current.currentTime = abs;
    }
    if (splitBottomVideoRef.current) {
      splitBottomVideoRef.current.currentTime = abs;
    }
  };

  const handleSave = async () => {
    if (!project || !config) return;
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/editor/${project._id}`, {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      markSaved();
      toast.success('Settings saved & applied to all project clips!');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkForReview = async () => {
    if (!project || !config || markingReview) return;
    const targetClipId = config.clipId || projectClips[0]?._id;
    if (!targetClipId) {
      setError('No clip associated with this project yet. Generate clips first.');
      return;
    }
    setMarkingReview(true);
    setError('');
    try {
      await handleSave();
      await apiFetch(`/clips/${targetClipId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'review' }),
      });
      setMarkedReview(true);
      toast.success('Saved & moved clip to Review Queue!');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMarkingReview(false);
    }
  };

  const handleExport = async () => {
    if (!project || !config) return;
    await handleSave();
    try {
      const res = await apiFetch<{ job: Job }>(`/editor/${project._id}/export`, {
        method: 'POST',
      });
      setExportJob(res.job);
      toast.info('Rendering MP4 export...');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const probeBrowserMediaDuration = (file: File, kind: 'video' | 'audio'): Promise<number> => {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const el = document.createElement(kind);
      el.preload = 'metadata';
      el.onloadedmetadata = () => {
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 10;
        URL.revokeObjectURL(url);
        resolve(dur);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(10);
      };
      el.src = url;
    });
  };

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dur = await probeBrowserMediaDuration(file, 'audio');
      const res = await uploadFileWithProgress<{ url: string }>('/ai/upload-asset', file, 'file', () => {});
      addAudioTrackItem(res.url, file.name, dur);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddTrackMedia = async (
    track: 'video' | 'video2' | 'audio' | 'overlay',
    file: File
  ) => {
    setError('');
    try {
      const res = await uploadFileWithProgress<{ url: string; mimetype: string; filename: string }>(
        '/ai/upload-asset',
        file,
        'file',
        () => {}
      );
      if (track === 'video') {
        const dur = await probeBrowserMediaDuration(file, 'video');
        addVideoClipItem(res.url, file.name.replace(/\.[^.]+$/, ''), dur, 0, dur);
      } else if (track === 'video2') {
        const dur = await probeBrowserMediaDuration(file, 'video');
        addVideo2ClipItem(res.url, file.name.replace(/\.[^.]+$/, ''), dur, 0, dur);
      } else if (track === 'audio') {
        const dur = await probeBrowserMediaDuration(file, 'audio');
        addAudioTrackItem(res.url, file.name.replace(/\.[^.]+$/, ''), dur);
      } else {
        const isVid = res.mimetype.startsWith('video');
        const dur = isVid ? await probeBrowserMediaDuration(file, 'video') : 6;
        addPipItem(res.url, file.name, isVid ? 'video' : 'image', dur);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFileWithProgress<{ url: string; mimetype: string; filename: string }>(
        '/ai/upload-asset',
        file,
        'file',
        () => {}
      );
      const isVid = res.mimetype.startsWith('video');
      const dur = isVid ? await probeBrowserMediaDuration(file, 'video') : 6;
      addPipItem(res.url, res.filename, isVid ? 'video' : 'image', dur);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const applyCreatorPreset = (presetId: string) => {
    if (presetId === 'hormozi') {
      updateCaptionStyle({
        template: 'hormozi',
        color: '#FFFFFF',
        highlightColor: '#FACC15',
        bgColor: 'rgba(0,0,0,0.7)',
        fontSize: 30,
        position: 'center',
        enabled: true,
      });
      updateVideoEffects({ preset: 'vibrant', brightness: 0.04, contrast: 1.18, saturation: 1.35, vignette: 0.15 });
      updateMotion({ preset: 'zoom_in', intensity: 1.1 });
      updateAudioEffects({ eqPreset: 'voice_boost', bassGain: -2, trebleGain: 5 });
    } else if (presetId === 'podcast') {
      updateCaptionStyle({
        template: 'podcast',
        color: '#FFFFFF',
        highlightColor: '#A78BFA',
        bgColor: 'rgba(124,92,255,0.85)',
        fontSize: 24,
        position: 'bottom',
        enabled: true,
      });
      updateVideoEffects({ preset: 'natural', brightness: 0.02, contrast: 1.08, saturation: 1.05, vignette: 0.2 });
      updateMotion({ preset: 'none', scale: 1 });
      updateAudioEffects({ eqPreset: 'voice_boost', bassGain: -1, trebleGain: 4, autoDucking: true });
    } else if (presetId === 'cinematic') {
      updateCaptionStyle({
        template: 'minimal',
        color: '#F4F4F5',
        highlightColor: '#38BDF8',
        bgColor: 'transparent',
        fontSize: 22,
        position: 'bottom',
        enabled: true,
      });
      updateVideoEffects({ preset: 'cinematic', brightness: -0.04, contrast: 1.24, saturation: 1.12, vignette: 0.5 });
      updateMotion({ preset: 'pan_right', intensity: 0.9 });
      updateAudioEffects({ eqPreset: 'warm_lofi', bassGain: 3, trebleGain: -2, fadeIn: 0.6, fadeOut: 0.8 });
    }
  };

  const startOverlayCanvasDrag = (e: React.MouseEvent, itemId: string, origX: number, origY: number) => {
    e.stopPropagation();
    selectItem(itemId);
    const box = previewBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: MouseEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      let nextX = Math.min(92, Math.max(8, origX + dxPct));
      let nextY = Math.min(92, Math.max(8, origY + dyPct));
      if (Math.abs(nextX - 50) < 3) nextX = 50; // center snap
      updateItem(itemId, {
        style: {
          ...(config?.items.find((i) => i.id === itemId)?.style || {
            x: 50,
            y: 25,
            fontSize: 20,
            color: '#fff',
          }),
          x: Number(nextX.toFixed(1)),
          y: Number(nextY.toFixed(1)),
        },
      });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleGenerateMetadata = async () => {
    if (!config || !project) return;
    setMetaLoading(true);
    try {
      const excerpt = config.captions.map((c) => c.text).join(' ');
      const res = await apiFetch<{ metadata: EditConfig['metadata'] }>('/ai/metadata', {
        method: 'POST',
        body: JSON.stringify({
          provider: project.aiProvider,
          title: config.metadata.title || project.title,
          transcriptExcerpt: excerpt,
          platform: config.targetPlatform,
        }),
      });
      updateConfig({ metadata: res.metadata });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMetaLoading(false);
    }
  };

  // Active caption & word highlighting
  const activeCaption = useMemo(() => {
    if (!config?.captionStyle.enabled) return null;
    const absTime = primaryVideoItem
      ? primaryVideoItem.trimStart + Math.max(0, currentTime - primaryVideoItem.startTime)
      : currentTime;
    return config.captions.find((c) => absTime >= c.start && absTime <= c.end) || null;
  }, [config, currentTime, primaryVideoItem]);

  const activeOverlays = useMemo(() => {
    if (!config) return [];
    return config.items.filter(
      (i) =>
        (i.track === 'overlay' || i.track === 'video2') &&
        (i.type === 'text' || i.type === 'image' || i.type === 'video') &&
        currentTime >= i.startTime &&
        currentTime <= i.startTime + i.duration
    );
  }, [config, currentTime]);

  const selectedItem = useMemo(
    () => config?.items.find((i) => i.id === selectedItemId) || null,
    [config, selectedItemId]
  );

  const fx = config?.videoEffects || DEFAULT_VIDEO_EFFECTS;
  const mot = config?.motion || DEFAULT_MOTION;
  const spdCurve = config?.speedCurve || DEFAULT_SPEED_CURVE;
  const audioSpdCurve = config?.audioSpeedCurve || DEFAULT_SPEED_CURVE;
  const effectiveAudioCurve = audioSpdCurve.syncWithVideo ? spdCurve : audioSpdCurve;
  const amb = config?.ambientConfig || DEFAULT_AMBIENT;
  const sp = config?.splitConfig || DEFAULT_SPLIT;
  const afx = config?.audioEffects || DEFAULT_AUDIO_EFFECTS;
  const addedFx = afx.addedAudio || DEFAULT_ADDED_AUDIO;

  const timelineProgress =
    totalDuration > 0 ? Math.min(1, Math.max(0, currentTime / totalDuration)) : 0;

  // Dynamic Motion & Keyframe Transform Style (with AE Easing Graph)
  const liveVideoStyle = useMemo((): React.CSSProperties => {
    const progress = applyEasing(timelineProgress, mot.easing || 'ease_in_out');
    const intensity = mot.intensity ?? 1;
    let dynScale = mot.scale;
    let dynX = mot.offsetX;
    let dynY = mot.offsetY;
    let dynRot = mot.rotation;

    if (mot.preset === 'zoom_in') {
      dynScale *= 1 + 0.22 * intensity * progress;
    } else if (mot.preset === 'zoom_out') {
      dynScale *= 1 + 0.22 * intensity * (1 - progress);
    } else if (mot.preset === 'pan_left') {
      dynScale *= 1.15;
      dynX += (5 - 10 * progress) * intensity;
    } else if (mot.preset === 'pan_right') {
      dynScale *= 1.15;
      dynX += (-5 + 10 * progress) * intensity;
    } else if (mot.preset === 'pulse') {
      dynScale *= 1 + Math.abs(Math.sin(currentTime * 3.5)) * 0.08 * intensity;
    } else if (mot.preset === 'shake' && isPlaying) {
      dynX += Math.sin(currentTime * 35) * 1.5 * intensity;
      dynY += Math.cos(currentTime * 29) * 1.5 * intensity;
      dynRot += Math.sin(currentTime * 24) * 1.2 * intensity;
    }

    // Interpolate any timeline Scale keyframes
    const scaleKfs = (config?.keyframes || []).filter((k) => k.property === 'scale');
    if (scaleKfs.length >= 2) {
      const prev = [...scaleKfs].reverse().find((k) => k.time <= currentTime) || scaleKfs[0];
      const next = scaleKfs.find((k) => k.time > currentTime) || scaleKfs[scaleKfs.length - 1];
      if (prev && next && next.time > prev.time) {
        const frac = applyEasing((currentTime - prev.time) / (next.time - prev.time), mot.easing);
        dynScale = prev.value + (next.value - prev.value) * frac;
      } else if (prev) {
        dynScale = prev.value;
      }
    } else if (scaleKfs.length === 1 && currentTime >= scaleKfs[0].time) {
      dynScale = scaleKfs[0].value;
    }

    const baseZoom = config?.cropMode !== 'blur_bg' ? (config?.cropZoom ?? 1) : 1;
    const finalScaleY = dynScale * baseZoom;
    const scaleX = mot.flipX ? -finalScaleY : finalScaleY;
    const rgbFilter =
      fx.fxOverlay === 'rgb_split'
        ? ' drop-shadow(3px 0 0 rgba(255,0,80,0.45)) drop-shadow(-3px 0 0 rgba(0,240,255,0.45))'
        : '';
    const flashBoost =
      fx.fxOverlay === 'flash' && isPlaying ? 1 + Math.max(0, Math.sin(currentTime * 8)) * 0.45 : 1;

    return {
      objectPosition: `${(config?.cropOffsetX ?? 0.5) * 100}% ${(config?.cropOffsetY ?? 0.5) * 100}%`,
      transform: `translate(${dynX}%, ${dynY}%) scale(${scaleX.toFixed(3)}, ${finalScaleY.toFixed(3)}) rotate(${dynRot.toFixed(2)}deg)`,
      opacity: mot.opacity,
      filter: `brightness(${((1 + (fx.brightness || 0)) * flashBoost).toFixed(2)}) contrast(${(fx.contrast ?? 1).toFixed(2)}) saturate(${(fx.saturation ?? 1).toFixed(2)}) blur(${fx.blur || 0}px)${rgbFilter}`,
      transition: isPlaying ? 'none' : 'transform 150ms ease, filter 150ms ease',
    };
  }, [
    mot,
    fx,
    currentTime,
    timelineProgress,
    isPlaying,
    config?.cropMode,
    config?.cropZoom,
    config?.cropOffsetX,
    config?.cropOffsetY,
    config?.keyframes,
  ]);

  // Real-time Speed Curve modulation during playback
  useEffect(() => {
    if (!videoRef.current || !config) return;
    const curveRate = sampleSpeedCurve(spdCurve.points, timelineProgress);
    const rate = Math.min(4, Math.max(0.25, (config.playbackSpeed || 1) * curveRate));
    videoRef.current.playbackRate = rate;
    if (compareVideoRef.current) {
      compareVideoRef.current.playbackRate = rate;
    }
    if (ambientVideoRef.current) {
      ambientVideoRef.current.playbackRate = rate;
    }
    if (splitBottomVideoRef.current) {
      splitBottomVideoRef.current.playbackRate = rate;
    }
    if (trackAudioRef.current) {
      trackAudioRef.current.playbackRate = rate;
    }
  }, [spdCurve.points, timelineProgress, config]);

  // Auto-switch Audio tab target when selecting a Video or Audio item on the timeline
  useEffect(() => {
    if (!selectedItem) return;
    if (selectedItem.track === 'audio') setAudioTarget('added');
    else if (selectedItem.track === 'video') setAudioTarget('video');
  }, [selectedItem]);

  const audioTrackItems = useMemo(
    () => config?.items.filter((i) => i.track === 'audio') || [],
    [config]
  );

  // Sync added Audio Track items (<audio ref={trackAudioRef} />) with timeline playback
  useEffect(() => {
    const audioEl = trackAudioRef.current;
    if (!audioEl || !config) return;

    const audioItems = config.items.filter((i) => i.track === 'audio' && i.src);
    const activeAudio = audioItems.find(
      (a) => currentTime >= a.startTime && currentTime <= a.startTime + a.duration
    );

    if (!activeAudio || !activeAudio.src) {
      if (!audioEl.paused) audioEl.pause();
      return;
    }

    if (audioEl.getAttribute('src') !== activeAudio.src) {
      audioEl.src = activeAudio.src;
    }

    const targetAudioTime =
      activeAudio.trimStart +
      Math.max(0, currentTime - activeAudio.startTime + (addedFx.offsetMs || 0) / 1000);
    if (Math.abs(audioEl.currentTime - targetAudioTime) > 0.35) {
      audioEl.currentTime = targetAudioTime;
    }

    const isMuted = audioTrackMuted || Boolean(addedFx.muted);
    let vol = isMuted ? 0 : Math.min(1, Math.max(0, config.bgMusicVolume ?? activeAudio.volume ?? 0.5));
    const relAudioTime = currentTime - activeAudio.startTime;
    if (addedFx.fadeIn > 0 && relAudioTime < addedFx.fadeIn) {
      vol *= Math.max(0, relAudioTime / addedFx.fadeIn);
    }
    const remAudio = activeAudio.duration - relAudioTime;
    if (addedFx.fadeOut > 0 && remAudio < addedFx.fadeOut) {
      vol *= Math.max(0, remAudio / addedFx.fadeOut);
    }

    audioEl.muted = isMuted;
    audioEl.volume = Math.min(1, Math.max(0, vol));
    const audioCurveRate = sampleSpeedCurve(effectiveAudioCurve.points, timelineProgress);
    audioEl.playbackRate = Math.min(4, Math.max(0.25, (addedFx.speed || 1) * audioCurveRate));

    if (isPlaying && !isMuted) {
      if (audioEl.paused) {
        void audioEl.play().catch(() => {});
      }
    } else if (!audioEl.paused) {
      audioEl.pause();
    }
  }, [config, currentTime, isPlaying, audioTrackMuted, addedFx]);

  // Live audio fade-in / fade-out envelope
  useEffect(() => {
    if (!videoRef.current || !config) return;
    let vol = afx.muted ? 0 : Math.min(1, config.masterVolume);
    if (afx.fadeIn > 0 && currentTime < afx.fadeIn) {
      vol *= Math.max(0, currentTime / afx.fadeIn);
    }
    const remaining = totalDuration - currentTime;
    if (afx.fadeOut > 0 && remaining < afx.fadeOut) {
      vol *= Math.max(0, remaining / afx.fadeOut);
    }
    videoRef.current.volume = Math.max(0, Math.min(1, vol));
  }, [currentTime, totalDuration, config?.masterVolume, afx.muted, afx.fadeIn, afx.fadeOut, config]);

  const applyMomentPunch = (mode: 'audio_high' | 'video_slow' | 'video_fast' | 'dual_impact') => {
    const p = timelineProgress;
    if (mode === 'audio_high') {
      const nextPts = buildMomentPunchCurve(effectiveAudioCurve.points, p, 1.85, 0.08);
      updateAudioSpeedCurve({ preset: 'custom', points: nextPts, syncWithVideo: false });
      updateAddedAudioEffects({ trebleGain: Math.max(5, addedFx.trebleGain) });
      addMarker(currentTime, 'High-Tone Punch', 'beat');
    } else if (mode === 'video_slow') {
      const nextPts = buildMomentPunchCurve(spdCurve.points, p, 0.4, 0.09);
      updateSpeedCurve({ preset: 'custom', points: nextPts });
      addMarker(currentTime, 'Slow-Mo Dip', 'user');
    } else if (mode === 'video_fast') {
      const nextPts = buildMomentPunchCurve(spdCurve.points, p, 2.2, 0.08);
      updateSpeedCurve({ preset: 'custom', points: nextPts });
      addMarker(currentTime, 'Speed Burst', 'user');
    } else {
      const nextVid = buildMomentPunchCurve(spdCurve.points, p, 0.45, 0.09);
      const nextAud = buildMomentPunchCurve(effectiveAudioCurve.points, p, 1.75, 0.09);
      updateSpeedCurve({ preset: 'custom', points: nextVid });
      updateAudioSpeedCurve({ preset: 'custom', points: nextAud, syncWithVideo: false });
      updateAddedAudioEffects({ trebleGain: Math.max(5, addedFx.trebleGain) });
      addMarker(currentTime, 'Dual Impact', 'beat');
    }
  };

  const handleSoundToVideoRamp = async () => {
    const audioSrc = audioTrackItems[0]?.src || primaryVideoItem?.src || project?.videoUrl;
    if (!audioSrc) return;
    setReactiveLoading(true);
    try {
      const pts = await analyzeAudioPeaksToCurve(audioSrc);
      updateSpeedCurve({ preset: 'custom', points: pts });
      setSpeedTarget('video');
    } finally {
      setReactiveLoading(false);
    }
  };

  const handleVideoToAudioRamp = () => {
    const pts = buildSceneReactiveAudioCurve(
      project?.sceneBoundaries || [],
      primaryVideoItem?.trimStart || 0,
      totalDuration
    );
    updateAudioSpeedCurve({ preset: 'custom', points: pts, syncWithVideo: false });
    setSpeedTarget('audio');
  };

  // Pro Keyboard Shortcuts (Space, Ctrl+Z, Ctrl+Y, S, P, Delete, Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        redo();
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        if (selectedItemId) {
          e.preventDefault();
          splitItemAtPlayhead(selectedItemId);
        }
      } else if (e.key.toLowerCase() === 'p' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        applyMomentPunch('audio_high');
      } else if (e.key === 'Delete' && selectedItemId) {
        e.preventDefault();
        removeItem(selectedItemId);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTimeline(Math.max(0, currentTime - 0.5));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTimeline(Math.min(totalDuration, currentTime + 0.5));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!project || !config) {
    return (
      <div className="p-10 text-center space-y-4">
        <p className="text-zinc-400 text-sm">
          {error || 'No project loaded in the Video Editor yet.'}
        </p>
        <button
          onClick={() => navigate('/clip-generator')}
          className="px-4 py-2 rounded-xl bg-violet-600 text-sm font-medium text-white"
        >
          Open AI Clip Generator
        </button>
      </div>
    );
  }

  return (
    <div className="editor-film-suite h-[calc(100vh-0px)] flex flex-col bg-[#09090d] overflow-hidden">
      {/* Top Editor Bar */}
      <div className="h-14 px-4 border-b border-[#1f1f2e] bg-[#0d0d14] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-semibold text-sm text-white truncate max-w-[180px]">
            {project.title}
          </h2>
          {dirty && (
            <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
              Unsaved
            </span>
          )}
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) applyCreatorPreset(e.target.value);
              e.target.value = '';
            }}
            className="hidden md:block px-2.5 py-1 rounded-lg bg-[#161624] border border-violet-500/30 text-[11px] text-violet-200 cursor-pointer"
          >
            <option value="" disabled>
              1-Click Style Presets
            </option>
            <option value="hormozi">Hormozi Viral</option>
            <option value="podcast">Podcast Clean + Ducking</option>
            <option value="cinematic">Cinematic Reel</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={undo}
            disabled={past.length === 0}
            title="Undo"
            className="p-2 rounded-lg bg-[#161622] border border-[#262638] text-zinc-300 hover:text-white disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Redo"
            className="p-2 rounded-lg bg-[#161622] border border-[#262638] text-zinc-300 hover:text-white disabled:opacity-40"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-[#181825] hover:bg-[#222234] border border-[#2b2b40] text-xs font-medium text-zinc-200 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save'}
          </button>

          <button
            onClick={() => (markedReview ? navigate('/review') : void handleMarkForReview())}
            disabled={markingReview}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition ${
              markedReview
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/35 text-amber-200'
            }`}
            title="Save settings and move clip to Review Queue"
          >
            {markingReview ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
            )}
            {markingReview
              ? 'Marking...'
              : markedReview
                ? 'In Review ✓ (View)'
                : 'Mark for Review'}
          </button>

          <button
            onClick={handleExport}
            disabled={Boolean(exportJob && exportJob.status === 'processing')}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            {exportJob?.status === 'processing' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Exporting {exportJob.progress}%
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export {config.quality}
              </>
            )}
          </button>

          {exportedUrl && (
            <>
              <a
                href={exportedUrl}
                download
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
              >
                Download MP4
              </a>
              <button
                onClick={() => navigate(`/schedule?project=${project._id}`)}
                className="px-3 py-1.5 rounded-lg bg-cyan-600/20 border border-cyan-500/40 text-cyan-300 text-xs font-semibold flex items-center gap-1"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                Schedule
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main 3-Column Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANEL */}
        <div className="w-80 border-r border-[#1f1f2e] bg-[#0e0e16] flex flex-col shrink-0">
          <div className="grid grid-cols-5 border-b border-[#1f1f2e] text-[10px] font-medium">
            {[
              { id: 'clips', label: 'Clips', icon: Scissors },
              { id: 'audit', label: 'Audit', icon: ShieldCheck },
              { id: 'motion', label: 'Motion', icon: Move },
              { id: 'speed', label: 'Speed', icon: Gauge },
              { id: 'color', label: 'Color', icon: Palette },
              { id: 'captions', label: 'Captions', icon: Captions },
              { id: 'audio', label: 'Audio', icon: Music },
              { id: 'graph', label: 'Graph', icon: Workflow },
              { id: 'text', label: 'Text/PiP', icon: Type },
              { id: 'metadata', label: 'AI Meta', icon: Sparkles },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setLeftTab(t.id as LeftTab)}
                className={`py-2 flex flex-col items-center gap-0.5 border-b-2 transition ${
                  leftTab === t.id
                    ? 'border-violet-500 text-violet-300 bg-violet-500/5'
                    : 'border-transparent text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {leftTab === 'clips' && (
              <div className="space-y-3">
                <span className="text-xs font-semibold text-white block">
                  AI Logical Clips ({projectClips.length})
                </span>
                {projectClips.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No AI clip suggestions yet for this project.
                  </p>
                ) : (
                  projectClips.map((c, idx) => {
                    const isActiveClip = config.clipId === c._id;
                    return (
                      <div
                        key={c._id}
                        onClick={async () => {
                          const res = await apiFetch<{ editConfig: EditConfig }>(
                            `/clips/${c._id}/open-in-editor`,
                            { method: 'POST' }
                          );
                          loadEditor(project, res.editConfig);
                          if (videoRef.current) {
                            videoRef.current.currentTime = c.startTime;
                          }
                        }}
                        className={`p-3 rounded-xl border cursor-pointer transition space-y-1 ${
                          isActiveClip
                            ? 'bg-violet-600/20 border-violet-500'
                            : 'bg-[#141420] border-[#262638] hover:border-violet-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-violet-300">Clip #{idx + 1}</span>
                          <span className="font-mono text-cyan-300">
                            {c.startTime.toFixed(1)}s → {c.endTime.toFixed(1)}s
                          </span>
                        </div>
                        <p className="text-xs font-medium text-white line-clamp-1">{c.title}</p>
                        <div className="flex items-center justify-between pt-1 gap-1">
                          <p className="text-[11px] text-zinc-400">
                            {Math.round(c.duration)}s • {c.engagementScore}
                          </p>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (project.videoUrl) {
                                  addVideo2ClipItem(
                                    project.videoUrl,
                                    c.title.slice(0, 22),
                                    c.duration,
                                    c.startTime,
                                    c.endTime
                                  );
                                }
                              }}
                              title="Add to Video 2 track (same frame)"
                              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-[10px] font-semibold text-amber-200"
                            >
                              + Video 2
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (project.videoUrl) {
                                  addVideoClipItem(
                                    project.videoUrl,
                                    c.title,
                                    c.duration,
                                    c.startTime,
                                    c.endTime
                                  );
                                }
                              }}
                              className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-500/40 text-[10px] font-semibold text-cyan-200"
                            >
                              + Append
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === 'audit' && (
              <RetentionAuditPanel
                config={config}
                silenceBoundaries={project.silenceBoundaries || []}
                onInsertHook={() => {
                  addTextOverlay(config.metadata.hook || 'Wait until you see this...', true);
                }}
                onAddZoomPunch={() => {
                  updateMotion({ preset: 'zoom_in', intensity: 1.25 });
                }}
                onTightenDeadAir={() => tightenDeadAir(project.silenceBoundaries || [])}
                onEnableCaptions={() =>
                  updateCaptionStyle({ enabled: true, template: 'hormozi', highlightColor: '#FACC15' })
                }
                onJumpToTime={seekTimeline}
                onAddBrollMarker={(t, label) => addMarker(t, label, 'user')}
              />
            )}

            {leftTab === 'motion' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Camera Motion & Transform</span>
                  <button
                    onClick={() => updateMotion(DEFAULT_MOTION)}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">Keyframe Animation Preset</label>
                  <select
                    value={mot.preset}
                    onChange={(e) =>
                      updateMotion({ preset: e.target.value as MotionConfig['preset'] })
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                  >
                    <option value="none">None (Static)</option>
                    <option value="zoom_in">Ken Burns Zoom In</option>
                    <option value="zoom_out">Ken Burns Zoom Out</option>
                    <option value="pan_left">Smooth Pan Left</option>
                    <option value="pan_right">Smooth Pan Right</option>
                    <option value="pulse">Beat Pulse</option>
                    <option value="shake">Dynamic Impact Shake</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Scale ({Math.round(mot.scale * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={2.2}
                    step={0.05}
                    value={mot.scale}
                    onChange={(e) => updateMotion({ scale: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Pan X ({mot.offsetX}%)</label>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      step={1}
                      value={mot.offsetX}
                      onChange={(e) => updateMotion({ offsetX: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Pan Y ({mot.offsetY}%)</label>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      step={1}
                      value={mot.offsetY}
                      onChange={(e) => updateMotion({ offsetY: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">Rotation ({mot.rotation}°)</label>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={mot.rotation}
                    onChange={(e) => updateMotion({ rotation: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Opacity ({Math.round(mot.opacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={mot.opacity}
                      onChange={(e) => updateMotion({ opacity: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Motion Speed ({mot.intensity.toFixed(1)}x)
                    </label>
                    <input
                      type="range"
                      min={0.2}
                      max={2}
                      step={0.1}
                      value={mot.intensity}
                      onChange={(e) => updateMotion({ intensity: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <MotionEasingGraph
                  easing={mot.easing}
                  onChange={(easing) => updateMotion({ easing })}
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateMotion({ flipX: !mot.flipX })}
                    className={`py-2 px-2.5 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 ${
                      mot.flipX
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#141420] border-[#262638] text-zinc-300'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    Mirror Flip
                  </button>
                  <button
                    type="button"
                    onClick={() => addMarker(currentTime, 'Freeze Frame', 'user')}
                    className="py-2 px-2.5 rounded-lg text-xs font-medium border bg-[#141420] border-[#262638] text-zinc-300 hover:border-violet-500 flex items-center justify-center gap-1.5"
                  >
                    <Snowflake className="w-3.5 h-3.5 text-cyan-300" />
                    Freeze Pin
                  </button>
                </div>
              </div>
            )}

            {leftTab === 'speed' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0b0b12] border border-[#222234]">
                  <button
                    type="button"
                    onClick={() => setSpeedTarget('video')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition ${
                      speedTarget === 'video'
                        ? 'bg-cyan-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Video Velocity
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeedTarget('audio')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition ${
                      speedTarget === 'audio'
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Audio Velocity
                  </button>
                </div>

                {speedTarget === 'video' ? (
                  <SpeedCurveEditor
                    speedCurve={spdCurve}
                    progress={timelineProgress}
                    onChange={updateSpeedCurve}
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-xl bg-[#13131f] border border-emerald-500/30 space-y-2">
                      <label className="flex items-center justify-between text-xs text-emerald-200 font-medium cursor-pointer">
                        <span>Sync Audio to Video Velocity</span>
                        <input
                          type="checkbox"
                          checked={Boolean(audioSpdCurve.syncWithVideo)}
                          onChange={(e) =>
                            updateAudioSpeedCurve({ syncWithVideo: e.target.checked })
                          }
                        />
                      </label>
                      {!audioSpdCurve.syncWithVideo && (
                        <button
                          type="button"
                          onClick={() =>
                            updateAudioSpeedCurve({
                              preset: spdCurve.preset,
                              points: spdCurve.points,
                            })
                          }
                          className="w-full py-1.5 rounded-lg bg-[#1b1b2b] hover:bg-emerald-600/25 border border-[#2c2c42] text-[11px] text-zinc-200"
                        >
                          Copy Video Curve → Audio
                        </button>
                      )}
                    </div>

                    <SpeedCurveEditor
                      speedCurve={effectiveAudioCurve}
                      progress={timelineProgress}
                      onChange={(patch) =>
                        updateAudioSpeedCurve({ ...patch, syncWithVideo: false })
                      }
                    />
                  </div>
                )}

                {/* Sudden Moment Punch & Reactive Audio/Video Velocity */}
                <div className="p-3 rounded-xl bg-[#13131f] border border-amber-500/25 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-amber-300">
                      Punch @ Playhead ({currentTime.toFixed(1)}s)
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">Key: P</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyMomentPunch('audio_high')}
                      className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/35 text-[10px] font-semibold text-amber-200 text-left"
                    >
                      High-Tone Audio
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMomentPunch('video_slow')}
                      className="py-1.5 px-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-500/35 text-[10px] font-semibold text-cyan-200 text-left"
                    >
                      Video Slow-Mo
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMomentPunch('video_fast')}
                      className="py-1.5 px-2 rounded-lg bg-violet-500/15 hover:bg-violet-500/30 border border-violet-500/35 text-[10px] font-semibold text-violet-200 text-left"
                    >
                      Video Speed Burst
                    </button>
                    <button
                      type="button"
                      onClick={() => applyMomentPunch('dual_impact')}
                      className="py-1.5 px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-[10px] font-semibold text-rose-200 text-left"
                    >
                      Dual Impact
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#222234] space-y-1.5">
                    <span className="text-[10px] font-semibold text-zinc-400 block">
                      Auto-Reactive Velocity
                    </span>
                    <button
                      type="button"
                      onClick={handleSoundToVideoRamp}
                      disabled={reactiveLoading}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#191928] hover:bg-cyan-600/25 border border-[#2a2a40] text-[11px] text-cyan-200 font-medium"
                    >
                      {reactiveLoading
                        ? 'Analyzing Audio Peaks...'
                        : 'Sound Peaks → Video Speed'}
                    </button>
                    <button
                      type="button"
                      onClick={handleVideoToAudioRamp}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#191928] hover:bg-emerald-600/25 border border-[#2a2a40] text-[11px] text-emerald-200 font-medium"
                    >
                      Scene Cuts → Audio Velocity
                    </button>
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'color' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Color Grading & LUTs</span>
                  <button
                    onClick={() => updateVideoEffects(DEFAULT_VIDEO_EFFECTS)}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {COLOR_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => updateVideoEffects({ preset: p.id, ...p.patch })}
                      className={`p-2 rounded-lg text-xs font-medium border text-left transition ${
                        fx.preset === p.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#141420] border-[#262638] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Brightness ({fx.brightness >= 0 ? `+${fx.brightness.toFixed(2)}` : fx.brightness.toFixed(2)})
                  </label>
                  <input
                    type="range"
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    value={fx.brightness}
                    onChange={(e) => updateVideoEffects({ brightness: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Contrast ({fx.contrast.toFixed(2)})
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={fx.contrast}
                    onChange={(e) => updateVideoEffects({ contrast: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Saturation ({fx.saturation.toFixed(2)})
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={2.5}
                    step={0.05}
                    value={fx.saturation}
                    onChange={(e) => updateVideoEffects({ saturation: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Blur ({fx.blur}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={fx.blur}
                      onChange={(e) => updateVideoEffects({ blur: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Vignette ({Math.round(fx.vignette * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={fx.vignette}
                      onChange={(e) => updateVideoEffects({ vignette: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#1f1f2e] space-y-2">
                  <label className="text-xs font-semibold text-white block">
                    CapCut / AE Visual FX
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'none', label: 'None' },
                        { id: 'rgb_split', label: 'RGB Split' },
                        { id: 'letterbox', label: '2.35:1 Cinema' },
                        { id: 'film_grain', label: 'Film Grain' },
                        { id: 'glitch', label: 'Scanlines' },
                        { id: 'flash', label: 'Beat Flash' },
                      ] as const
                    ).map((efx) => (
                      <button
                        key={efx.id}
                        type="button"
                        onClick={() => updateVideoEffects({ fxOverlay: efx.id })}
                        className={`p-1.5 rounded-lg text-[11px] font-medium border text-left ${
                          (fx.fxOverlay || 'none') === efx.id
                            ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                            : 'bg-[#141420] border-[#262638] text-zinc-400'
                        }`}
                      >
                        {efx.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'graph' && (
              <VideoGraphPanel
                config={config}
                onSelectNode={(target) => {
                  if (target === 'format') return;
                  setLeftTab(target);
                }}
              />
            )}

            {leftTab === 'captions' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Animated Captions</span>
                  <input
                    type="checkbox"
                    checked={config.captionStyle.enabled}
                    onChange={(e) => updateCaptionStyle({ enabled: e.target.checked })}
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-[#141420] border border-[#242436] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-cyan-300">
                      Dual-Language / Hinglish Subtitles
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.captionStyle.dualLanguage)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          generateDualCaptions(config.captionStyle.secondaryLang || 'hinglish');
                        } else {
                          updateCaptionStyle({ dualLanguage: false });
                        }
                      }}
                    />
                  </div>
                  {config.captionStyle.dualLanguage && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => generateDualCaptions('hinglish')}
                        className={`py-1 rounded text-[10px] font-medium border ${
                          (config.captionStyle.secondaryLang || 'hinglish') === 'hinglish'
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                        }`}
                      >
                        Hinglish Mix
                      </button>
                      <button
                        type="button"
                        onClick={() => generateDualCaptions('hi')}
                        className={`py-1 rounded text-[10px] font-medium border ${
                          config.captionStyle.secondaryLang === 'hi'
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                        }`}
                      >
                        Hindi Tag
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">Style Template</label>
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    {CAPTION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => updateCaptionStyle({ template: tpl.id, ...tpl.patch })}
                        className={`p-2 rounded-lg text-xs font-medium border text-left transition ${
                          config.captionStyle.template === tpl.id
                            ? 'bg-violet-600/20 border-violet-500 text-white'
                            : 'bg-[#141420] border-[#262638] text-zinc-400'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Position Preset</label>
                    <select
                      value={config.captionStyle.position}
                      onChange={(e) => {
                        const pos = e.target.value as CaptionStyleConfig['position'];
                        const yMap = { top: 18, center: 50, bottom: 80 };
                        updateCaptionStyle({ position: pos, yOffset: yMap[pos] });
                      }}
                      className="w-full mt-1 px-2 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                    >
                      <option value="bottom">Bottom</option>
                      <option value="center">Center</option>
                      <option value="top">Top</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Font Size ({config.captionStyle.fontSize}px)
                    </label>
                    <input
                      type="range"
                      min={8}
                      max={56}
                      step={1}
                      value={config.captionStyle.fontSize}
                      onChange={(e) => updateCaptionStyle({ fontSize: Number(e.target.value) })}
                      className="w-full mt-2 accent-violet-500 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">
                    Vertical Position ({Math.round(config.captionStyle.yOffset ?? 80)}%) — or drag on preview
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={config.captionStyle.yOffset ?? (config.captionStyle.position === 'top' ? 18 : config.captionStyle.position === 'center' ? 50 : 80)}
                    onChange={(e) => updateCaptionStyle({ yOffset: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Alignment</label>
                    <div className="grid grid-cols-3 gap-1 mt-1">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateCaptionStyle({ align: al })}
                          className={`py-1 rounded text-[10px] font-medium border capitalize ${
                            (config.captionStyle.align || 'center') === al
                              ? 'bg-violet-600/25 border-violet-500 text-white'
                              : 'bg-[#141420] border-[#262638] text-zinc-400'
                          }`}
                        >
                          {al}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Words / Screen</label>
                    <div className="grid grid-cols-4 gap-1 mt-1">
                      {[3, 4, 6, 0].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => updateCaptionStyle({ wordsPerChunk: w })}
                          className={`py-1 rounded text-[10px] font-medium border ${
                            (config.captionStyle.wordsPerChunk ?? 4) === w
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                              : 'bg-[#141420] border-[#262638] text-zinc-400'
                          }`}
                        >
                          {w === 0 ? 'All' : w}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] text-zinc-300">
                  <label className="flex items-center justify-between p-2 rounded-lg bg-[#141420] border border-[#262638] cursor-pointer">
                    <span>Auto-Emoji</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.captionStyle.autoEmoji)}
                      onChange={(e) => updateCaptionStyle({ autoEmoji: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between p-2 rounded-lg bg-[#141420] border border-[#262638] cursor-pointer">
                    <span>Text Outline</span>
                    <input
                      type="checkbox"
                      checked={config.captionStyle.textStroke ?? true}
                      onChange={(e) => updateCaptionStyle({ textStroke: e.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between p-2 rounded-lg bg-[#141420] border border-[#262638] cursor-pointer">
                    <span>Black BG</span>
                    <input
                      type="checkbox"
                      checked={Boolean(
                        config.captionStyle.bgColor &&
                          config.captionStyle.bgColor !== 'transparent'
                      )}
                      onChange={(e) =>
                        updateCaptionStyle({
                          bgColor: e.target.checked ? 'rgba(0,0,0,0.65)' : 'transparent',
                        })
                      }
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Text Color</label>
                    <input
                      type="color"
                      value={config.captionStyle.color}
                      onChange={(e) => updateCaptionStyle({ color: e.target.value })}
                      className="w-full h-8 mt-1 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Word Highlight</label>
                    <input
                      type="color"
                      value={config.captionStyle.highlightColor}
                      onChange={(e) => updateCaptionStyle({ highlightColor: e.target.value })}
                      className="w-full h-8 mt-1 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1f1f2e] space-y-2">
                  <span className="text-xs font-semibold text-zinc-300">Edit Transcript</span>
                  {config.captions.map((seg, idx) => (
                    <div key={seg.id} className="p-2 rounded-lg bg-[#141420] border border-[#242436] space-y-1.5">
                      <span className="text-[10px] font-mono text-cyan-400">
                        {seg.start.toFixed(1)}s – {seg.end.toFixed(1)}s
                      </span>
                      <textarea
                        rows={2}
                        value={seg.text}
                        onChange={(e) => {
                          const newText = e.target.value;
                          const tokens = newText.trim().split(/\s+/).filter(Boolean);
                          const dur = Math.max(0.4, seg.end - seg.start);
                          const step = tokens.length > 0 ? dur / tokens.length : dur;
                          const rebuiltWords = tokens.map((word, wIdx) => ({
                            word,
                            start: Number((seg.start + wIdx * step).toFixed(2)),
                            end: Number((seg.start + (wIdx + 1) * step).toFixed(2)),
                          }));
                          const next = config.captions.map((c, i) =>
                            i === idx ? { ...c, text: newText, words: rebuiltWords } : c
                          );
                          updateCaptions(next);
                        }}
                        className="w-full bg-[#0b0b12] px-2 py-1 rounded text-xs text-zinc-100 focus:outline-none resize-none border border-[#262638]"
                      />
                      {config.captionStyle.dualLanguage && (
                        <input
                          type="text"
                          value={seg.secondaryText || ''}
                          placeholder="Secondary Hinglish/Hindi line..."
                          onChange={(e) => {
                            const next = config.captions.map((c, i) =>
                              i === idx ? { ...c, secondaryText: e.target.value } : c
                            );
                            updateCaptions(next);
                          }}
                          className="w-full bg-[#0b0b12] px-2 py-1 rounded text-[11px] text-cyan-300 focus:outline-none border border-[#262638]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {leftTab === 'text' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-white">Add Text or Hook Overlay</label>
                  <input
                    type="text"
                    value={newOverlayText}
                    onChange={(e) => setNewOverlayText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => addTextOverlay(newOverlayText, false)}
                      className="py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                    >
                      + Add Text
                    </button>
                    <button
                      onClick={() => addTextOverlay(newOverlayText, true)}
                      className="py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white"
                    >
                      + Hook Banner
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#1f1f2e] space-y-2">
                  <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
                    B-Roll / Picture-in-Picture
                  </label>
                  <p className="text-[11px] text-zinc-400">
                    Overlay an image or reaction clip on the same video, then drag it on the preview.
                  </p>
                  <label className="block p-3 rounded-xl border border-dashed border-[#2b2b42] text-center text-xs text-zinc-300 hover:border-amber-400 cursor-pointer">
                    Upload B-Roll Image / Video
                    <input type="file" accept="image/*,video/*" className="hidden" onChange={handlePipUpload} />
                  </label>
                </div>
              </div>
            )}

            {leftTab === 'audio' && (
              <div className="space-y-4">
                <AudioSpectrumMeter
                  videoEl={audioTarget === 'added' ? trackAudioRef.current : videoRef.current}
                  isPlaying={isPlaying}
                  bassGain={audioTarget === 'added' ? addedFx.bassGain : afx.bassGain}
                  trebleGain={audioTarget === 'added' ? addedFx.trebleGain : afx.trebleGain}
                  muted={audioTarget === 'added' ? Boolean(addedFx.muted || audioTrackMuted) : afx.muted}
                />

                {/* Clear 2-Channel Audio Target Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0b0b12] border border-[#222234]">
                  <button
                    type="button"
                    onClick={() => setAudioTarget('video')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition ${
                      audioTarget === 'video'
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Video Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioTarget('added')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition ${
                      audioTarget === 'added'
                        ? 'bg-emerald-600 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Added Audio ({audioTrackItems.length})
                  </button>
                </div>

                {audioTarget === 'added' ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-xl bg-[#13131f] border border-emerald-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-emerald-300">
                          Added Audio Volume ({Math.round((config.bgMusicVolume ?? 0.35) * 100)}%)
                        </span>
                        <button
                          onClick={() => {
                            const nextMuted = !(addedFx.muted || audioTrackMuted);
                            setAudioTrackMuted(nextMuted);
                            updateAddedAudioEffects({ muted: nextMuted });
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1 border ${
                            addedFx.muted || audioTrackMuted
                              ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                              : 'bg-[#141420] border-[#262638] text-zinc-300'
                          }`}
                        >
                          {addedFx.muted || audioTrackMuted ? (
                            <VolumeX className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                          {addedFx.muted || audioTrackMuted ? 'Muted' : 'Active'}
                        </button>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={config.bgMusicVolume}
                        onChange={(e) => updateConfig({ bgMusicVolume: Number(e.target.value) })}
                        className="w-full"
                      />

                      {audioTrackItems.length === 0 ? (
                        <p className="text-[11px] text-zinc-400">
                          No added audio track yet. Upload one below or click <strong>+</strong> on
                          the <code>AUDIO</code> timeline track.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {audioTrackItems.map((a) => (
                            <div
                              key={a.id}
                              onClick={() => selectItem(a.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between cursor-pointer border ${
                                a.id === selectedItemId
                                  ? 'bg-emerald-500/20 border-emerald-400 text-white'
                                  : 'bg-[#0b0b12] border-[#242436] text-zinc-300'
                              }`}
                            >
                              <span className="truncate">{a.label}</span>
                              <span className="font-mono text-[10px] text-zinc-400 shrink-0 ml-2">
                                {a.startTime.toFixed(1)}s • {a.duration.toFixed(1)}s
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <label className="block p-2 rounded-xl border border-dashed border-[#2b2b42] text-center text-xs text-zinc-300 hover:border-emerald-400 cursor-pointer">
                        + Add / Upload Audio Track (MP3/WAV)
                        <input type="file" accept="audio/*" className="hidden" onChange={handleMusicUpload} />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-zinc-400">Fade In ({addedFx.fadeIn}s)</label>
                        <input
                          type="range"
                          min={0}
                          max={4}
                          step={0.2}
                          value={addedFx.fadeIn}
                          onChange={(e) => updateAddedAudioEffects({ fadeIn: Number(e.target.value) })}
                          className="w-full mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-400">Fade Out ({addedFx.fadeOut}s)</label>
                        <input
                          type="range"
                          min={0}
                          max={4}
                          step={0.2}
                          value={addedFx.fadeOut}
                          onChange={(e) => updateAddedAudioEffects({ fadeOut: Number(e.target.value) })}
                          className="w-full mt-1"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] text-zinc-400">Equalizer Preset</label>
                      <div className="grid grid-cols-2 gap-1.5 mt-1">
                        {EQ_PRESETS.map((eq) => (
                          <button
                            key={eq.id}
                            onClick={() =>
                              updateAddedAudioEffects({
                                eqPreset: eq.id,
                                bassGain: eq.bass,
                                trebleGain: eq.treble,
                              })
                            }
                            className={`p-1.5 rounded-lg text-[11px] font-medium border text-left ${
                              addedFx.eqPreset === eq.id
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                : 'bg-[#141420] border-[#262638] text-zinc-400'
                            }`}
                          >
                            {eq.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-zinc-400">
                          Bass ({addedFx.bassGain >= 0 ? `+${addedFx.bassGain}` : addedFx.bassGain} dB)
                        </label>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={addedFx.bassGain}
                          onChange={(e) => updateAddedAudioEffects({ bassGain: Number(e.target.value) })}
                          className="w-full mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-400">
                          Treble ({addedFx.trebleGain >= 0 ? `+${addedFx.trebleGain}` : addedFx.trebleGain} dB)
                        </label>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={addedFx.trebleGain}
                          onChange={(e) => updateAddedAudioEffects({ trebleGain: Number(e.target.value) })}
                          className="w-full mt-1"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-zinc-400">Playback Speed ({addedFx.speed}x)</label>
                      <div className="grid grid-cols-4 gap-1.5 mt-1">
                        {[0.75, 1, 1.25, 1.5].map((sp) => (
                          <button
                            key={sp}
                            onClick={() => updateAddedAudioEffects({ speed: sp })}
                            className={`py-1.5 rounded-lg text-xs border ${
                              addedFx.speed === sp
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : 'bg-[#141420] border-[#262638] text-zinc-400'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#1f1f2e] space-y-3">
                      <div>
                        <label className="text-[11px] text-zinc-400">
                          Audio Timing Offset ({addedFx.offsetMs >= 0 ? `+${addedFx.offsetMs}` : addedFx.offsetMs} ms)
                        </label>
                        <input
                          type="range"
                          min={-500}
                          max={500}
                          step={25}
                          value={addedFx.offsetMs}
                          onChange={(e) => updateAddedAudioEffects({ offsetMs: Number(e.target.value) })}
                          className="w-full mt-1"
                        />
                      </div>

                      <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                        <span>Auto-Duck Added Audio on Speech</span>
                        <input
                          type="checkbox"
                          checked={Boolean(afx.autoDucking)}
                          onChange={(e) => updateAudioEffects({ autoDucking: e.target.checked })}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <>
                <div className="flex items-center justify-between">
                  <label className="text-xs text-zinc-300 font-medium">
                    Video Original Volume ({Math.round(config.masterVolume * 100)}%)
                  </label>
                  <button
                    onClick={() => updateAudioEffects({ muted: !afx.muted })}
                    className={`px-2.5 py-1 rounded-lg text-[11px] flex items-center gap-1 border ${
                      afx.muted
                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                        : 'bg-[#141420] border-[#262638] text-zinc-300'
                    }`}
                  >
                    {afx.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    {afx.muted ? 'Muted' : 'Active'}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={config.masterVolume}
                  onChange={(e) => updateConfig({ masterVolume: Number(e.target.value) })}
                  className="w-full"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">Fade In ({afx.fadeIn}s)</label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.2}
                      value={afx.fadeIn}
                      onChange={(e) => updateAudioEffects({ fadeIn: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">Fade Out ({afx.fadeOut}s)</label>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.2}
                      value={afx.fadeOut}
                      onChange={(e) => updateAudioEffects({ fadeOut: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400">Equalizer Preset</label>
                  <div className="grid grid-cols-2 gap-1.5 mt-1">
                    {EQ_PRESETS.map((eq) => (
                      <button
                        key={eq.id}
                        onClick={() =>
                          updateAudioEffects({
                            eqPreset: eq.id,
                            bassGain: eq.bass,
                            trebleGain: eq.treble,
                          })
                        }
                        className={`p-1.5 rounded-lg text-[11px] font-medium border text-left ${
                          afx.eqPreset === eq.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-[#141420] border-[#262638] text-zinc-400'
                        }`}
                      >
                        {eq.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Bass ({afx.bassGain >= 0 ? `+${afx.bassGain}` : afx.bassGain} dB)
                    </label>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={afx.bassGain}
                      onChange={(e) => updateAudioEffects({ bassGain: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      Treble ({afx.trebleGain >= 0 ? `+${afx.trebleGain}` : afx.trebleGain} dB)
                    </label>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={afx.trebleGain}
                      onChange={(e) => updateAudioEffects({ trebleGain: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-zinc-400">Playback Speed ({config.playbackSpeed}x)</label>
                  <div className="grid grid-cols-4 gap-1.5 mt-1">
                    {[0.75, 1, 1.25, 1.5].map((sp) => (
                      <button
                        key={sp}
                        onClick={() => updateConfig({ playbackSpeed: sp })}
                        className={`py-1.5 rounded-lg text-xs border ${
                          config.playbackSpeed === sp
                            ? 'bg-violet-600 border-violet-500 text-white'
                            : 'bg-[#141420] border-[#262638] text-zinc-400'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#1f1f2e] space-y-3">
                  <div>
                    <label className="text-[11px] text-zinc-400">
                      A/V Lip-Sync Offset ({(afx.syncOffsetMs || 0) >= 0 ? `+${afx.syncOffsetMs || 0}` : afx.syncOffsetMs} ms)
                    </label>
                    <input
                      type="range"
                      min={-500}
                      max={500}
                      step={25}
                      value={afx.syncOffsetMs || 0}
                      onChange={(e) => updateAudioEffects({ syncOffsetMs: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>

                  <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                    <span>Auto-Duck Music on Speech</span>
                    <input
                      type="checkbox"
                      checked={Boolean(afx.autoDucking)}
                      onChange={(e) => updateAudioEffects({ autoDucking: e.target.checked })}
                    />
                  </label>

                  <label className="text-xs font-semibold text-white block pt-1">Background Music</label>
                  <label className="block p-3 rounded-xl border border-dashed border-[#2b2b42] text-center text-xs text-zinc-400 hover:border-violet-500 cursor-pointer">
                    {config.bgMusicUrl ? 'Replace Background Track' : 'Upload MP3 / WAV Track'}
                    <input type="file" accept="audio/*" className="hidden" onChange={handleMusicUpload} />
                  </label>
                </div>
                </>
                )}
              </div>
            )}

            {leftTab === 'metadata' && (
              <div className="space-y-3">
                <button
                  onClick={handleGenerateMetadata}
                  disabled={metaLoading}
                  className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  {metaLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Regenerate AI Metadata
                </button>
                <div>
                  <label className="text-[11px] text-zinc-400">Title</label>
                  <input
                    type="text"
                    value={config.metadata.title}
                    onChange={(e) =>
                      updateConfig({ metadata: { ...config.metadata, title: e.target.value } })
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">Description</label>
                  <textarea
                    rows={3}
                    value={config.metadata.description}
                    onChange={(e) =>
                      updateConfig({ metadata: { ...config.metadata, description: e.target.value } })
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">Hashtags (comma separated)</label>
                  <input
                    type="text"
                    value={config.metadata.hashtags.join(', ')}
                    onChange={(e) =>
                      updateConfig({
                        metadata: {
                          ...config.metadata,
                          hashtags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        },
                      })
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-cyan-300"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400">Call to Action</label>
                  <input
                    type="text"
                    value={config.metadata.cta}
                    onChange={(e) =>
                      updateConfig({ metadata: { ...config.metadata, cta: e.target.value } })
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CENTER: VIDEO PREVIEW */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#07070b] relative overflow-hidden">
          <div className="mb-3 flex items-center gap-3">
            <button
              onClick={() => setShowSafeArea((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 border ${
                showSafeArea
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-[#141420] border-[#262638] text-zinc-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Safe Area
            </button>
            <button
              onClick={() => setCompareMode((c) => !c)}
              className={`px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 border ${
                compareMode
                  ? 'bg-violet-500/20 border-violet-500 text-violet-200'
                  : 'bg-[#141420] border-[#262638] text-zinc-400'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              Before / After
            </button>
            <span className="text-xs font-mono text-zinc-400">
              {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
            </span>
          </div>

          <div
            ref={previewBoxRef}
            className={`relative bg-black rounded-2xl overflow-hidden border border-[#2a2a3e] shadow-2xl flex items-center justify-center ${
              config.aspectRatio === '9:16'
                ? 'h-[410px] aspect-[9/16]'
                : config.aspectRatio === '1:1'
                  ? 'h-[370px] aspect-square'
                  : 'w-[540px] max-w-full aspect-video'
            }`}
          >
            {/* Ambient Light Background Layer (fills blank space in 9:16 / 1:1) */}
            {project.videoUrl && config.cropMode === 'blur_bg' && config.aspectRatio !== '16:9' && (
              amb.mode === 'color_glow' ? (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, ${amb.color}, #050508 88%)`,
                    opacity: amb.brightness,
                  }}
                />
              ) : (
                <video
                  ref={ambientVideoRef}
                  src={project.videoUrl}
                  muted
                  onLoadedMetadata={(e) => {
                    if (primaryVideoItem) {
                      e.currentTarget.currentTime = primaryVideoItem.trimStart;
                    }
                  }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none scale-110"
                  style={{
                    filter: `blur(${amb.blur}px) brightness(${amb.brightness}) saturate(1.35)`,
                  }}
                />
              )
            )}

            {project.videoUrl && config.cropMode === 'split_stack' && config.aspectRatio === '9:16' ? (
              <div
                className={`w-full h-full flex ${
                  sp.layout === 'left_right' ? 'flex-row' : 'flex-col'
                }`}
                style={{ gap: `${sp.dividerPx}px`, backgroundColor: '#000' }}
              >
                <div
                  onMouseDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const ox = sp.topX;
                    const oy = sp.topY;
                    const onMove = (ev: MouseEvent) => {
                      updateSplitConfig({
                        topX: Number(Math.min(1, Math.max(0, ox - (ev.clientX - startX) / rect.width)).toFixed(2)),
                        topY: Number(Math.min(1, Math.max(0, oy - (ev.clientY - startY) / rect.height)).toFixed(2)),
                      });
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                  style={{ flex: sp.layout === 'focus_70_30' ? '65 1 0%' : '1 1 0%' }}
                  className="relative overflow-hidden cursor-move"
                >
                  <video
                    ref={videoRef}
                    src={primaryVideoItem?.src || project.videoUrl}
                    muted={Boolean(afx.muted)}
                    onLoadedMetadata={(e) => {
                      if (primaryVideoItem) e.currentTarget.currentTime = primaryVideoItem.trimStart;
                    }}
                    onTimeUpdate={handleTimeUpdate}
                    onEnded={() => setIsPlaying(false)}
                    className="w-full h-full object-cover"
                    style={{
                      objectPosition: `${sp.topX * 100}% ${sp.topY * 100}%`,
                      transform: `scale(${sp.topZoom})`,
                    }}
                  />
                  <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-[9px] text-zinc-200 pointer-events-none">
                    Cam A (Drag)
                  </span>
                </div>
                <div
                  onMouseDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const ox = sp.botX;
                    const oy = sp.botY;
                    const onMove = (ev: MouseEvent) => {
                      updateSplitConfig({
                        botX: Number(Math.min(1, Math.max(0, ox - (ev.clientX - startX) / rect.width)).toFixed(2)),
                        botY: Number(Math.min(1, Math.max(0, oy - (ev.clientY - startY) / rect.height)).toFixed(2)),
                      });
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                  style={{ flex: sp.layout === 'focus_70_30' ? '35 1 0%' : '1 1 0%' }}
                  className="relative overflow-hidden cursor-move"
                >
                  <video
                    ref={splitBottomVideoRef}
                    src={primaryVideoItem?.src || project.videoUrl}
                    muted
                    onLoadedMetadata={(e) => {
                      if (primaryVideoItem) e.currentTarget.currentTime = primaryVideoItem.trimStart;
                    }}
                    className="w-full h-full object-cover"
                    style={{
                      objectPosition: `${sp.botX * 100}% ${sp.botY * 100}%`,
                      transform: `scale(${sp.botZoom})`,
                    }}
                  />
                  <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/65 text-[9px] text-zinc-200 pointer-events-none">
                    Cam B (Drag)
                  </span>
                </div>
              </div>
            ) : project.videoUrl ? (
              <video
                ref={videoRef}
                src={primaryVideoItem?.src || project.videoUrl}
                muted={Boolean(afx.muted)}
                onMouseDown={(e) => {
                  if (config.cropMode === 'blur_bg') return;
                  const box = previewBoxRef.current;
                  if (!box) return;
                  const rect = box.getBoundingClientRect();
                  const startX = e.clientX;
                  const startY = e.clientY;
                  const origX = config.cropOffsetX ?? 0.5;
                  const origY = config.cropOffsetY ?? 0.5;
                  const onMove = (ev: MouseEvent) => {
                    const dx = (ev.clientX - startX) / rect.width;
                    const dy = (ev.clientY - startY) / rect.height;
                    updateConfig(
                      {
                        cropOffsetX: Number(Math.min(1, Math.max(0, origX - dx)).toFixed(2)),
                        cropOffsetY: Number(Math.min(1, Math.max(0, origY - dy)).toFixed(2)),
                      },
                      false
                    );
                  };
                  const onUp = () => {
                    window.removeEventListener('mousemove', onMove);
                    window.removeEventListener('mouseup', onUp);
                  };
                  window.addEventListener('mousemove', onMove);
                  window.addEventListener('mouseup', onUp);
                }}
                onLoadedMetadata={(e) => {
                  if (primaryVideoItem) {
                    e.currentTarget.currentTime = primaryVideoItem.trimStart;
                  }
                }}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setIsPlaying(false)}
                data-preserve-radius="true"
                className={`relative z-[1] ${
                  config.cropMode === 'blur_bg'
                    ? 'max-w-full max-h-full w-auto h-auto object-contain overflow-hidden'
                    : config.fitBehavior === 'contain'
                      ? 'w-full h-full object-contain'
                      : 'w-full h-full object-cover cursor-move'
                }`}
                style={{
                  ...liveVideoStyle,
                  borderRadius:
                    config.cropMode === 'blur_bg' ? `${amb.cornerRadius || 0}px` : undefined,
                }}
              />
            ) : (
              <div className="text-xs text-zinc-500">No video loaded</div>
            )}

            {/* Before / After Original Split Video */}
            {compareMode && project.videoUrl && (
              <>
                <div
                  className="absolute inset-0 pointer-events-none overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - comparePct}% 0 0)` }}
                >
                  <video
                    ref={compareVideoRef}
                    src={project.videoUrl}
                    muted
                    className="w-full h-full object-contain bg-black"
                  />
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold text-zinc-300">
                    ORIGINAL
                  </span>
                </div>
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-violet-600/90 text-[10px] font-bold text-white pointer-events-none">
                  EDITED
                </span>
                <div
                  style={{ left: `${comparePct}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#fff] pointer-events-none z-20"
                />
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={comparePct}
                  onChange={(e) => setComparePct(Number(e.target.value))}
                  aria-label="Before and after comparison"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                />
              </>
            )}

            {/* Live Vignette Overlay */}
            {fx.vignette > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(circle, transparent 45%, rgba(0,0,0,${(fx.vignette * 0.85).toFixed(2)}) 100%)`,
                }}
              />
            )}

            {/* CapCut / AE Visual FX Overlays */}
            {fx.fxOverlay === 'letterbox' && (
              <>
                <div className="absolute top-0 inset-x-0 h-[11%] bg-black pointer-events-none" />
                <div className="absolute bottom-0 inset-x-0 h-[11%] bg-black pointer-events-none" />
              </>
            )}
            {fx.fxOverlay === 'glitch' && (
              <div
                className="absolute inset-0 pointer-events-none opacity-35"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(0,0,0,0.6) 0px, rgba(0,0,0,0.6) 1px, transparent 1px, transparent 4px)',
                }}
              />
            )}
            {fx.fxOverlay === 'film_grain' && (
              <div
                className="absolute inset-0 pointer-events-none opacity-20 mix-blend-overlay"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(255,255,255,0.4) 1px, transparent 0)',
                  backgroundSize: '3px 3px',
                }}
              />
            )}

            {/* Safe-area overlay */}
            {showSafeArea && config.aspectRatio === '9:16' && (
              <div className="absolute inset-x-3 top-10 bottom-16 border border-dashed border-cyan-400/35 pointer-events-none rounded-lg" />
            )}

            {/* Draggable On-Canvas Text & B-Roll/PiP Video/Image Overlays */}
            {activeOverlays.map((ov) =>
              ov.type === 'video' && ov.src ? (
                <SyncedOverlayVideo
                  key={ov.id}
                  item={ov}
                  timelineTime={currentTime}
                  isPlaying={isPlaying}
                  playbackRate={Math.min(
                    4,
                    Math.max(
                      0.25,
                      (config.playbackSpeed || 1) * sampleSpeedCurve(spdCurve.points, timelineProgress)
                    )
                  )}
                  selected={ov.id === selectedItemId}
                  onMouseDown={(e) =>
                    startOverlayCanvasDrag(e, ov.id, ov.style?.x ?? 70, ov.style?.y ?? 25)
                  }
                />
              ) : ov.type === 'image' && ov.src ? (
                <img
                  key={ov.id}
                  src={ov.src}
                  alt={ov.label}
                  onMouseDown={(e) =>
                    startOverlayCanvasDrag(e, ov.id, ov.style?.x ?? 70, ov.style?.y ?? 25)
                  }
                  style={{
                    left: `${ov.style?.x ?? 70}%`,
                    top: `${ov.style?.y ?? 25}%`,
                    width: `${ov.style?.fontSize || 34}%`,
                    transform: 'translate(-50%, -50%)',
                    mixBlendMode: (ov.style?.blendMode || 'normal') as React.CSSProperties['mixBlendMode'],
                    filter: ov.style?.chromaKey ? 'contrast(1.15) saturate(1.1)' : undefined,
                  }}
                  className={`absolute z-20 rounded-xl shadow-2xl border-2 cursor-move ${
                    ov.id === selectedItemId ? 'border-cyan-400' : 'border-white/30'
                  }`}
                />
              ) : (
                <div
                  key={ov.id}
                  onMouseDown={(e) =>
                    startOverlayCanvasDrag(e, ov.id, ov.style?.x ?? 50, ov.style?.y ?? 20)
                  }
                  style={{
                    left: `${ov.style?.x ?? 50}%`,
                    top: `${ov.style?.y ?? 20}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: ov.style?.bgColor || 'rgba(0,0,0,0.65)',
                    color: ov.style?.color || '#fff',
                    fontSize: `${ov.style?.fontSize || 18}px`,
                  }}
                  className={`absolute z-20 max-w-[88%] text-center px-3 py-1.5 rounded-xl font-bold shadow-lg cursor-move select-none ${
                    ov.id === selectedItemId ? 'ring-2 ring-cyan-400' : ''
                  }`}
                >
                  {ov.text}
                </div>
              )
            )}

            {/* Animated Word-by-Word Chunked Captions (z-20, draggable) */}
            {activeCaption && (() => {
              const absTime = primaryVideoItem
                ? primaryVideoItem.trimStart + Math.max(0, currentTime - primaryVideoItem.startTime)
                : currentTime;
              const chunkLimit = config.captionStyle.wordsPerChunk ?? 4;
              const allWords = activeCaption.words && activeCaption.words.length > 0
                ? activeCaption.words
                : activeCaption.text.split(/\s+/).filter(Boolean).map((w, i, arr) => {
                    const step = (activeCaption.end - activeCaption.start) / Math.max(1, arr.length);
                    return {
                      word: w,
                      start: activeCaption.start + i * step,
                      end: activeCaption.start + (i + 1) * step,
                    };
                  });

              let displayWords = allWords;
              if (chunkLimit > 0 && allWords.length > chunkLimit) {
                const activeIdx = Math.max(
                  0,
                  allWords.findIndex((w) => absTime >= w.start && absTime <= w.end)
                );
                const page = Math.floor(activeIdx / chunkLimit);
                displayWords = allWords.slice(page * chunkLimit, (page + 1) * chunkLimit);
              }

              const emojiMap: Record<string, string> = {
                money: '💰',
                fire: '🔥',
                time: '⏱️',
                idea: '💡',
                work: '💻',
                story: '📖',
                secret: '🤫',
                best: '🏆',
                never: '🚫',
                daily: '📅',
              };
              const yPct =
                config.captionStyle.yOffset ??
                (config.captionStyle.position === 'top'
                  ? 18
                  : config.captionStyle.position === 'center'
                    ? 50
                    : 80);
              const align = config.captionStyle.align || 'center';

              return (
                <div
                  data-caption-overlay="true"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const box = previewBoxRef.current;
                    if (!box) return;
                    const rect = box.getBoundingClientRect();
                    const startY = e.clientY;
                    const origY = yPct;
                    const onMove = (ev: MouseEvent) => {
                      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
                      updateCaptionStyle({
                        yOffset: Math.round(Math.min(92, Math.max(8, origY + dyPct))),
                      });
                    };
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove);
                      window.removeEventListener('mouseup', onUp);
                    };
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                  }}
                  className="absolute inset-x-3 z-20 px-3 py-1.5 rounded-xl cursor-ns-resize select-none"
                  style={{
                    top: `${yPct}%`,
                    transform: 'translateY(-50%)',
                    backgroundColor: config.captionStyle.bgColor || 'transparent',
                    fontSize: `${Math.max(6, Math.round((config.captionStyle.fontSize || 24) * 0.5))}px`,
                    textAlign: align,
                    textShadow:
                      config.captionStyle.textStroke ?? true
                        ? '0 2px 6px rgba(0,0,0,0.95), 0 0 2px #000'
                        : undefined,
                  }}
                >
                  <div className="font-extrabold leading-snug">
                    {displayWords.map((w, idx) => {
                      const isActive = absTime >= w.start && absTime <= w.end;
                      const clean = w.word.toLowerCase().replace(/[^a-z]/g, '');
                      const emoji = config.captionStyle.autoEmoji ? emojiMap[clean] : undefined;
                      return (
                        <span
                          key={idx}
                          style={{
                            color: isActive
                              ? config.captionStyle.highlightColor
                              : config.captionStyle.color,
                          }}
                          className={`inline-block mx-0.5 transition-transform ${
                            isActive ? 'scale-110' : ''
                          }`}
                        >
                          {w.word}
                          {emoji ? ` ${emoji}` : ''}
                        </span>
                      );
                    })}
                  </div>
                  {config.captionStyle.dualLanguage && activeCaption.secondaryText && (
                    <p className="mt-1 text-[11px] font-semibold text-cyan-300 leading-tight">
                      {activeCaption.secondaryText.split(/\s+/).slice(0, chunkLimit || 12).join(' ')}
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* RIGHT PANEL: PROPERTIES */}
        <div className="w-72 border-l border-[#1f1f2e] bg-[#0e0e16] p-4 overflow-y-auto space-y-5 shrink-0">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-3">
              <Sliders className="w-3.5 h-3.5" />
              Format & Framing
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-zinc-400">Target Platform</label>
                <select
                  value={config.targetPlatform}
                  onChange={(e) =>
                    updateConfig({ targetPlatform: e.target.value as PlatformTarget })
                  }
                  className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
                >
                  <option value="youtube_shorts">YouTube Shorts (9:16)</option>
                  <option value="instagram_reels">Instagram Reels (9:16)</option>
                  <option value="tiktok">TikTok (9:16)</option>
                  <option value="facebook_reels">Facebook Reels (9:16)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] text-zinc-400">Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-1.5 mt-1">
                  {(['9:16', '16:9', '1:1'] as const).map((ar) => (
                    <button
                      key={ar}
                      onClick={() => updateConfig({ aspectRatio: ar })}
                      className={`py-1.5 rounded-lg text-xs font-medium border ${
                        config.aspectRatio === ar
                          ? 'bg-violet-600 border-violet-500 text-white'
                          : 'bg-[#141420] border-[#262638] text-zinc-400'
                      }`}
                    >
                      {ar}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] text-zinc-400">Frame Fit Solution</label>
                <div className="grid grid-cols-3 gap-1 mt-1">
                  <button
                    type="button"
                    onClick={() => updateConfig({ cropMode: 'make_it_fit' })}
                    className={`py-2 px-1.5 rounded-lg text-[10px] font-semibold border transition ${
                      config.cropMode === 'make_it_fit' || config.cropMode === 'smart_center' || config.cropMode === 'manual'
                        ? 'bg-violet-600 border-violet-500 text-white'
                        : 'bg-[#141420] border-[#262638] text-zinc-400 hover:text-white'
                    }`}
                  >
                    1. Make Fit
                  </button>
                  <button
                    type="button"
                    onClick={() => updateConfig({ cropMode: 'blur_bg' })}
                    className={`py-2 px-1.5 rounded-lg text-[10px] font-semibold border transition ${
                      config.cropMode === 'blur_bg'
                        ? 'bg-cyan-600 border-cyan-500 text-white'
                        : 'bg-[#141420] border-[#262638] text-zinc-400 hover:text-white'
                    }`}
                  >
                    2. Ambient
                  </button>
                  <button
                    type="button"
                    onClick={() => updateConfig({ cropMode: 'split_stack', aspectRatio: '9:16' })}
                    className={`py-2 px-1.5 rounded-lg text-[10px] font-semibold border transition ${
                      config.cropMode === 'split_stack'
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-[#141420] border-[#262638] text-zinc-400 hover:text-white'
                    }`}
                  >
                    3. Split 2P
                  </button>
                </div>
              </div>

              {config.cropMode === 'split_stack' && (
                <div className="p-3 rounded-xl bg-[#13131f] border border-emerald-500/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-emerald-300">
                      Split 2P Orientation
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateSplitConfig({
                            topX: sp.botX,
                            topY: sp.botY,
                            topZoom: sp.botZoom,
                            botX: sp.topX,
                            botY: sp.topY,
                            botZoom: sp.topZoom,
                          })
                        }
                        className="text-[10px] text-cyan-300 hover:text-cyan-200"
                      >
                        Swap A↔B
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSplitConfig(DEFAULT_SPLIT)}
                        className="text-[10px] text-zinc-400 hover:text-white"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'top_bottom', label: 'Top/Bot' },
                        { id: 'left_right', label: 'Side/Side' },
                        { id: 'focus_70_30', label: '65/35' },
                      ] as const
                    ).map((ly) => (
                      <button
                        key={ly.id}
                        type="button"
                        onClick={() => updateSplitConfig({ layout: ly.id })}
                        className={`py-1 rounded text-[10px] font-medium border ${
                          sp.layout === ly.id
                            ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                            : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                        }`}
                      >
                        {ly.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-[#1e1e2e]">
                    <span className="text-[10px] font-semibold text-zinc-300">
                      Cam A (Top/Left) • Zoom {sp.topZoom.toFixed(1)}x
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2.2}
                      step={0.05}
                      value={sp.topZoom}
                      onChange={(e) => updateSplitConfig({ topZoom: Number(e.target.value) })}
                      className="w-full"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        title="Cam A Pan X"
                        value={sp.topX}
                        onChange={(e) => updateSplitConfig({ topX: Number(e.target.value) })}
                      />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        title="Cam A Pan Y"
                        value={sp.topY}
                        onChange={(e) => updateSplitConfig({ topY: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1 border-t border-[#1e1e2e]">
                    <span className="text-[10px] font-semibold text-zinc-300">
                      Cam B (Bot/Right) • Zoom {sp.botZoom.toFixed(1)}x
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2.2}
                      step={0.05}
                      value={sp.botZoom}
                      onChange={(e) => updateSplitConfig({ botZoom: Number(e.target.value) })}
                      className="w-full"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        title="Cam B Pan X"
                        value={sp.botX}
                        onChange={(e) => updateSplitConfig({ botX: Number(e.target.value) })}
                      />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        title="Cam B Pan Y"
                        value={sp.botY}
                        onChange={(e) => updateSplitConfig({ botY: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-zinc-400">
                      Divider Gap ({sp.dividerPx}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={1}
                      value={sp.dividerPx}
                      onChange={(e) => updateSplitConfig({ dividerPx: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>
              )}

              {(config.cropMode === 'make_it_fit' ||
                config.cropMode === 'smart_center' ||
                config.cropMode === 'manual') && (
                <div className="p-3 rounded-xl bg-[#13131f] border border-violet-500/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-violet-300">
                      Make It Fit Controls
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          fitBehavior: 'cover',
                          cropZoom: 1,
                          cropOffsetX: 0.5,
                          cropOffsetY: 0.5,
                        })
                      }
                      className="text-[10px] text-zinc-400 hover:text-white"
                    >
                      Reset
                    </button>
                  </div>

                  {/* Quick Fit Presets */}
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          fitBehavior: 'contain',
                          cropZoom: 1,
                          cropOffsetX: 0.5,
                          cropOffsetY: 0.5,
                        })
                      }
                      className={`py-1 rounded text-[10px] font-medium border ${
                        config.fitBehavior === 'contain' && (config.cropZoom ?? 1) === 1
                          ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                          : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                      }`}
                    >
                      Fit Width
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          fitBehavior: 'cover',
                          cropZoom: 1,
                          cropOffsetX: 0.5,
                          cropOffsetY: 0.5,
                        })
                      }
                      className={`py-1 rounded text-[10px] font-medium border ${
                        (config.fitBehavior || 'cover') === 'cover' && (config.cropZoom ?? 1) === 1
                          ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                          : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                      }`}
                    >
                      Fill 9:16
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig({
                          fitBehavior: 'cover',
                          cropZoom: 1.45,
                          cropOffsetX: 0.5,
                          cropOffsetY: 0.4,
                        })
                      }
                      className={`py-1 rounded text-[10px] font-medium border ${
                        (config.cropZoom ?? 1) >= 1.4
                          ? 'bg-violet-600/25 border-violet-500 text-violet-200'
                          : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                      }`}
                    >
                      Close-Up
                    </button>
                  </div>

                  <div>
                    <label className="text-[10px] text-zinc-400">
                      Zoom / Fit Scale ({Math.round((config.cropZoom ?? 1) * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.05}
                      value={config.cropZoom ?? 1}
                      onChange={(e) => updateConfig({ cropZoom: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-400">
                        Pan X ({Math.round((config.cropOffsetX ?? 0.5) * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={config.cropOffsetX ?? 0.5}
                        onChange={(e) => updateConfig({ cropOffsetX: Number(e.target.value) })}
                        className="w-full mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400">
                        Pan Y ({Math.round((config.cropOffsetY ?? 0.5) * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={config.cropOffsetY ?? 0.5}
                        onChange={(e) => updateConfig({ cropOffsetY: Number(e.target.value) })}
                        className="w-full mt-1"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    Tip: You can also drag directly on the video preview to pan.
                  </p>
                </div>
              )}

              {config.cropMode === 'blur_bg' && (
                <div className="p-3 rounded-xl bg-[#13131f] border border-cyan-500/25 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-cyan-300">
                      Ambient Light Controls
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateAmbientConfig({ mode: 'video_glow' })}
                      className={`py-1.5 rounded-lg text-[10px] font-medium border ${
                        amb.mode === 'video_glow'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                      }`}
                    >
                      Video Glow
                    </button>
                    <button
                      type="button"
                      onClick={() => updateAmbientConfig({ mode: 'color_glow' })}
                      className={`py-1.5 rounded-lg text-[10px] font-medium border ${
                        amb.mode === 'color_glow'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#0b0b12] border-[#262638] text-zinc-400'
                      }`}
                    >
                      Custom Color
                    </button>
                  </div>

                  {amb.mode === 'video_glow' ? (
                    <div>
                      <label className="text-[10px] text-zinc-400">
                        Ambient Blur ({amb.blur}px)
                      </label>
                      <input
                        type="range"
                        min={8}
                        max={60}
                        step={2}
                        value={amb.blur}
                        onChange={(e) => updateAmbientConfig({ blur: Number(e.target.value) })}
                        className="w-full mt-1"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] text-zinc-400">Ambient Color</label>
                      <input
                        type="color"
                        value={amb.color}
                        onChange={(e) => updateAmbientConfig({ color: e.target.value })}
                        className="w-12 h-7 rounded bg-transparent cursor-pointer"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[10px] text-zinc-400">
                      Glow Brightness ({Math.round(amb.brightness * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={amb.brightness}
                      onChange={(e) => updateAmbientConfig({ brightness: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-zinc-400">
                      Clip Corner Radius ({amb.cornerRadius}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      step={2}
                      value={amb.cornerRadius}
                      onChange={(e) => updateAmbientConfig({ cornerRadius: Number(e.target.value) })}
                      className="w-full mt-1"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] text-zinc-400">Export Quality</label>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  {(['720p', '1080p'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => updateConfig({ quality: q })}
                      className={`py-1.5 rounded-lg text-xs font-medium border ${
                        config.quality === q
                          ? 'bg-violet-600 border-violet-500 text-white'
                          : 'bg-[#141420] border-[#262638] text-zinc-400'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {selectedItem && (
            <div className="pt-4 border-t border-[#1f1f2e] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Selected Element</span>
                <button
                  onClick={() => removeItem(selectedItem.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={selectedItem.label}
                onChange={(e) => updateItem(selectedItem.id, { label: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#141420] border border-[#262638] text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-zinc-500">Start (s)</label>
                  <input
                    type="number"
                    step={0.5}
                    value={selectedItem.startTime}
                    onChange={(e) =>
                      updateItem(selectedItem.id, { startTime: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-2 py-1 rounded bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500">Duration (s)</label>
                  <input
                    type="number"
                    step={0.5}
                    min={1}
                    value={selectedItem.duration}
                    onChange={(e) =>
                      updateItem(selectedItem.id, { duration: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-full px-2 py-1 rounded bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
              </div>
              {selectedItem.type === 'text' && (
                <div>
                  <label className="text-[10px] text-zinc-500">Overlay Text</label>
                  <input
                    type="text"
                    value={selectedItem.text || ''}
                    onChange={(e) => updateItem(selectedItem.id, { text: e.target.value })}
                    className="w-full px-2 py-1 rounded bg-[#141420] border border-[#262638] text-xs text-white"
                  />
                </div>
              )}
              {(selectedItem.type === 'image' ||
                (selectedItem.type === 'video' &&
                  (selectedItem.track === 'overlay' || selectedItem.track === 'video2'))) && (
                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] text-zinc-500">
                      Layer Width ({selectedItem.style?.fontSize || 38}%)
                    </label>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={selectedItem.style?.fontSize || 38}
                      onChange={(e) =>
                        updateItem(selectedItem.id, {
                          style: {
                            ...(selectedItem.style || { x: 70, y: 25, fontSize: 38, color: '#fff' }),
                            fontSize: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full mt-1"
                    />
                  </div>
                  {selectedItem.type === 'video' && (
                    <div>
                      <label className="text-[10px] text-zinc-500">
                        Layer Volume ({Math.round((selectedItem.volume ?? 0.5) * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedItem.volume ?? 0.5}
                        onChange={(e) =>
                          updateItem(selectedItem.id, { volume: Number(e.target.value) })
                        }
                        className="w-full mt-1"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-[10px] text-zinc-500">Blend Mode</label>
                    <select
                      value={selectedItem.style?.blendMode || 'normal'}
                      onChange={(e) =>
                        updateItem(selectedItem.id, {
                          style: {
                            ...(selectedItem.style || { x: 70, y: 25, fontSize: 34, color: '#fff' }),
                            blendMode: e.target.value as 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighten',
                          },
                        })
                      }
                      className="w-full px-2 py-1 rounded bg-[#141420] border border-[#262638] text-xs text-white"
                    >
                      <option value="normal">Normal</option>
                      <option value="screen">Screen (Light Glow)</option>
                      <option value="multiply">Multiply</option>
                      <option value="overlay">Overlay</option>
                      <option value="lighten">Lighten</option>
                    </select>
                  </div>
                </div>
              )}
              <div>
                <label className="text-[10px] text-zinc-500">Transition</label>
                <select
                  value={selectedItem.transition || 'none'}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      transition: e.target.value as 'none' | 'fade' | 'slide' | 'zoom',
                    })
                  }
                  className="w-full px-2 py-1 rounded bg-[#141420] border border-[#262638] text-xs text-white"
                >
                  <option value="none">None</option>
                  <option value="fade">Fade</option>
                  <option value="slide">Slide</option>
                  <option value="zoom">Zoom</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM: INTERACTIVE PRO TIMELINE */}
      <div className="editor-timeline-scroll">
        <InteractiveTimeline
          config={config}
          projectVideoUrl={project.videoUrl}
          silenceBoundaries={project.silenceBoundaries}
          totalDuration={totalDuration}
          currentTime={currentTime}
          isPlaying={isPlaying}
          zoom={zoom}
          selectedItemId={selectedItemId}
          onTogglePlay={togglePlay}
          onSeek={seekTimeline}
          onZoom={setZoom}
          onSelectItem={selectItem}
          onUpdateItem={updateItem}
          onSplitItem={splitItemAtPlayhead}
          onRippleDelete={rippleDeleteItem}
          onDetachAudio={detachAudioTrack}
          onAddMarker={addMarker}
          onRemoveMarker={removeMarker}
          onAddKeyframe={addKeyframe}
          onRemoveKeyframe={removeKeyframe}
          onAddTrackMedia={handleAddTrackMedia}
          videoMuted={Boolean(afx.muted)}
          audioTrackMuted={audioTrackMuted}
          onToggleVideoMute={() => updateAudioEffects({ muted: !afx.muted })}
          onToggleAudioTrackMute={() => setAudioTrackMuted((m) => !m)}
          onMomentPunch={() => applyMomentPunch('audio_high')}
        />
      </div>
      <audio ref={trackAudioRef} className="hidden" />
    </div>
  );
};
