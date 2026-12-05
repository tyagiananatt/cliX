export type AiProvider = 'gemini' | 'openai' | 'claude' | 'auto';
export type PlatformTarget = 'youtube_shorts' | 'instagram_reels' | 'tiktok' | 'facebook_reels';
export type ProjectStatus = 'draft' | 'processing' | 'ready' | 'exported' | 'failed';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  preferredAiProvider: AiProvider;
  preferredLanguage: 'en' | 'hi';
  connectedAccounts: {
    platform: PlatformTarget;
    handle: string;
    connectedAt: string;
    isDemo: boolean;
  }[];
  youtubeAuth?: {
    refreshToken: string;
    channelId?: string;
    channelTitle?: string;
    connectedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptWord {
  word: string;
  start: number;
  end: number;
}

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  secondaryText?: string;
  words: TranscriptWord[];
}

export interface ProjectDoc {
  _id: string;
  userId: string;
  title: string;
  type: 'long_to_short' | 'ai_generated';
  status: ProjectStatus;
  sourceType: 'upload' | 'youtube' | 'ai_prompt' | 'demo';
  sourceUrl?: string;
  videoPath?: string;
  videoUrl?: string;
  audioPath?: string;
  thumbnailUrl?: string;
  duration: number;
  width: number;
  height: number;
  fileSize?: number;
  language: 'en' | 'hi';
  aiProvider: AiProvider;
  transcript: TranscriptSegment[];
  silenceBoundaries: number[];
  sceneBoundaries: number[];
  prompt?: string;
  script?: string;
  storyboard?: StoryboardScene[];
  exportedUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoryboardScene {
  id: string;
  order: number;
  duration: number;
  narration: string;
  visualPrompt: string;
  captionText: string;
  mediaUrl?: string;
  mediaPath?: string;
  mediaType?: 'image' | 'video' | 'color';
  bgColor?: string;
}

export interface StitchedSegment {
  startTime: number;
  endTime: number;
  role: 'hook' | 'body' | 'payoff';
  text: string;
}

export interface ClipDoc {
  _id: string;
  projectId: string;
  userId: string;
  startTime: number;
  endTime: number;
  duration: number;
  title: string;
  description: string;
  hook: string;
  reason: string;
  suggestedPlatform: PlatformTarget;
  category: string;
  engagementScore: number;
  transcriptExcerpt: string;
  isStitched?: boolean;
  segments?: StitchedSegment[];
  status: 'suggested' | 'review' | 'editing' | 'exported';
  exportedUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineTrackItem {
  id: string;
  type: 'video' | 'audio' | 'text' | 'image';
  track: 'video' | 'video2' | 'audio' | 'overlay';
  label: string;
  startTime: number;
  duration: number;
  trimStart: number;
  trimEnd: number;
  src?: string;
  volume?: number;
  speed?: number;
  transition?: 'none' | 'fade' | 'slide' | 'zoom';
  text?: string;
  style?: {
    x: number;
    y: number;
    fontSize: number;
    color: string;
    bgColor?: string;
    fontWeight?: string;
    blendMode?: 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighten';
    chromaKey?: boolean;
  };
}

export interface CaptionStyleConfig {
  template: 'hormozi' | 'minimal' | 'neon' | 'podcast' | 'classic';
  fontFamily: string;
  fontSize: number;
  color: string;
  highlightColor: string;
  bgColor: string;
  position: 'bottom' | 'center' | 'top';
  yOffset?: number;
  align?: 'left' | 'center' | 'right';
  wordsPerChunk?: number;
  autoEmoji?: boolean;
  textStroke?: boolean;
  animation: 'word-pop' | 'karaoke' | 'fade' | 'none';
  enabled: boolean;
  dualLanguage?: boolean;
  secondaryLang?: 'hi' | 'hinglish';
}

export interface VideoEffectsConfig {
  preset: 'natural' | 'cinematic' | 'noir' | 'vibrant' | 'warm' | 'retro';
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  vignette: number;
  fxOverlay?: 'none' | 'rgb_split' | 'film_grain' | 'letterbox' | 'glitch' | 'flash';
}

export interface MotionConfig {
  preset: 'none' | 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'pulse' | 'shake';
  easing?: 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out' | 'spring';
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  opacity: number;
  intensity: number;
  flipX?: boolean;
}

export interface SpeedCurveConfig {
  preset: 'normal' | 'montage' | 'hero' | 'bullet' | 'jump_cut' | 'flash_in' | 'flash_out' | 'custom';
  points: Array<{ x: number; speed: number }>;
  smoothSlowMo: boolean;
  pitchLock: boolean;
  syncWithVideo?: boolean;
}

export interface AudioEffectsConfig {
  muted: boolean;
  fadeIn: number;
  fadeOut: number;
  eqPreset: 'flat' | 'voice_boost' | 'bass_boost' | 'crisp_treble' | 'warm_lofi';
  bassGain: number;
  trebleGain: number;
  syncOffsetMs?: number;
  autoDucking?: boolean;
  audioDetached?: boolean;
  addedAudio?: {
    muted: boolean;
    fadeIn: number;
    fadeOut: number;
    eqPreset: 'flat' | 'voice_boost' | 'bass_boost' | 'crisp_treble' | 'warm_lofi';
    bassGain: number;
    trebleGain: number;
    speed: number;
    offsetMs: number;
  };
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  kind: 'pause' | 'beat' | 'user';
}

export interface EditorKeyframe {
  id: string;
  time: number;
  property: 'scale' | 'opacity' | 'volume';
  value: number;
}

export interface AmbientConfig {
  mode: 'video_glow' | 'color_glow';
  blur: number;         // 10 to 60
  brightness: number;   // 0.2 to 1.0
  color: string;        // hex for color_glow
  cornerRadius: number; // 0 to 24 px
}

export interface SplitConfig {
  layout: 'top_bottom' | 'left_right' | 'focus_70_30';
  topX: number;    // 0..1
  topY: number;    // 0..1
  topZoom: number; // 1..2.2
  botX: number;    // 0..1
  botY: number;    // 0..1
  botZoom: number; // 1..2.2
  dividerPx: number;
}

export interface EditConfigDoc {
  _id: string;
  projectId: string;
  clipId?: string;
  userId: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  cropMode: 'smart_center' | 'blur_bg' | 'manual' | 'make_it_fit' | 'split_stack';
  cropOffsetX: number;
  cropOffsetY?: number;
  cropZoom?: number;
  fitBehavior?: 'cover' | 'contain';
  ambientConfig?: AmbientConfig;
  splitConfig?: SplitConfig;
  quality: '720p' | '1080p';
  targetPlatform: PlatformTarget;
  playbackSpeed: number;
  masterVolume: number;
  bgMusicUrl?: string;
  bgMusicVolume: number;
  videoEffects?: VideoEffectsConfig;
  motion?: MotionConfig;
  speedCurve?: SpeedCurveConfig;
  audioSpeedCurve?: SpeedCurveConfig;
  audioEffects?: AudioEffectsConfig;
  markers?: TimelineMarker[];
  keyframes?: EditorKeyframe[];
  items: TimelineTrackItem[];
  captions: TranscriptSegment[];
  captionStyle: CaptionStyleConfig;
  metadata: {
    title: string;
    description: string;
    hashtags: string[];
    keywords: string[];
    hook: string;
    cta: string;
  };
  updatedAt: string;
}

export interface ScheduledPostDoc {
  _id: string;
  userId: string;
  projectId: string;
  clipId?: string;
  title: string;
  description: string;
  hashtags: string[];
  platform: PlatformTarget;
  scheduledFor: string;
  status: 'scheduled' | 'demo_scheduled' | 'published' | 'failed';
  videoUrl: string;
  errorMessage?: string;
  isDemoMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JobDoc {
  _id: string;
  userId: string;
  projectId: string;
  type: 'transcribe_and_clip' | 'export_video' | 'generate_ai_video';
  status: JobStatus;
  progress: number;
  stage: string;
  payload?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: string;
  createdAt: string;
  updatedAt: string;
}
