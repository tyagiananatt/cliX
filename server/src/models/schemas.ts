import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    avatar: String,
    preferredAiProvider: { type: String, default: 'gemini' },
    preferredLanguage: { type: String, default: 'en' },
    connectedAccounts: { type: Array, default: [] },
    youtubeAuth: { type: Object, default: undefined },
  },
  { timestamps: true, _id: false }
);

const ProjectSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    type: { type: String, default: 'long_to_short' },
    status: { type: String, default: 'draft' },
    sourceType: { type: String, default: 'upload' },
    sourceUrl: String,
    videoPath: String,
    videoUrl: String,
    audioPath: String,
    thumbnailUrl: String,
    duration: { type: Number, default: 0 },
    width: { type: Number, default: 1920 },
    height: { type: Number, default: 1080 },
    fileSize: Number,
    language: { type: String, default: 'en' },
    aiProvider: { type: String, default: 'gemini' },
    transcript: { type: Array, default: [] },
    silenceBoundaries: { type: Array, default: [] },
    sceneBoundaries: { type: Array, default: [] },
    prompt: String,
    script: String,
    storyboard: { type: Array, default: [] },
    exportedUrl: String,
  },
  { timestamps: true, _id: false }
);

const ClipSchema = new Schema(
  {
    _id: { type: String, required: true },
    projectId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    startTime: { type: Number, required: true },
    endTime: { type: Number, required: true },
    duration: { type: Number, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    hook: { type: String, default: '' },
    reason: { type: String, default: '' },
    suggestedPlatform: { type: String, default: 'youtube_shorts' },
    category: { type: String, default: 'General' },
    engagementScore: { type: Number, default: 80 },
    transcriptExcerpt: { type: String, default: '' },
    status: { type: String, default: 'suggested' },
    exportedUrl: String,
  },
  { timestamps: true, _id: false }
);

const EditConfigSchema = new Schema(
  {
    _id: { type: String, required: true },
    projectId: { type: String, required: true, index: true },
    clipId: String,
    userId: { type: String, required: true, index: true },
    aspectRatio: { type: String, default: '9:16' },
    cropMode: { type: String, default: 'smart_center' },
    cropOffsetX: { type: Number, default: 0.5 },
    quality: { type: String, default: '1080p' },
    targetPlatform: { type: String, default: 'youtube_shorts' },
    playbackSpeed: { type: Number, default: 1 },
    masterVolume: { type: Number, default: 1 },
    bgMusicUrl: String,
    bgMusicVolume: { type: Number, default: 0.2 },
    items: { type: Array, default: [] },
    captions: { type: Array, default: [] },
    captionStyle: { type: Object, default: {} },
    metadata: { type: Object, default: {} },
  },
  { timestamps: true, _id: false }
);

const ScheduledPostSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    projectId: { type: String, required: true },
    clipId: String,
    title: { type: String, required: true },
    description: { type: String, default: '' },
    hashtags: { type: Array, default: [] },
    platform: { type: String, required: true },
    scheduledFor: { type: String, required: true },
    status: { type: String, default: 'demo_scheduled' },
    videoUrl: { type: String, required: true },
    errorMessage: String,
    isDemoMode: { type: Boolean, default: true },
  },
  { timestamps: true, _id: false }
);

const JobSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true, index: true },
    projectId: { type: String, required: true },
    type: { type: String, required: true },
    status: { type: String, default: 'queued' },
    progress: { type: Number, default: 0 },
    stage: { type: String, default: 'Queued' },
    payload: Object,
    result: Object,
    error: String,
  },
  { timestamps: true, _id: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const ProjectModel = mongoose.models.Project || mongoose.model('Project', ProjectSchema);
export const ClipModel = mongoose.models.Clip || mongoose.model('Clip', ClipSchema);
export const EditConfigModel =
  mongoose.models.EditConfig || mongoose.model('EditConfig', EditConfigSchema);
export const ScheduledPostModel =
  mongoose.models.ScheduledPost || mongoose.model('ScheduledPost', ScheduledPostSchema);
export const JobModel = mongoose.models.Job || mongoose.model('Job', JobSchema);
