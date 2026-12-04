import path from 'path';
import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env.js';
import { enqueueJob } from '../config/queue.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { uploadVideoMiddleware } from '../middleware/upload.js';
import { dbStore } from '../models/store.js';
import { createSampleDemoVideo, probeVideo } from '../services/video/ffmpegService.js';
import type { ProjectDoc } from '../types/models.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const projects = await dbStore.projects.findAll({ userId: req.userId });
    const clips = await dbStore.clips.findAll({ userId: req.userId });
    const posts = await dbStore.scheduledPosts.findAll({ userId: req.userId });

    const stats = {
      totalProjects: projects.length,
      uploadedVideos: projects.filter((p) => p.sourceType === 'upload' || p.sourceType === 'demo').length,
      generatedClips: clips.length,
      draftVideos: projects.filter((p) => p.status === 'draft' || p.status === 'ready').length,
      exportedVideos: projects.filter((p) => p.status === 'exported' || Boolean(p.exportedUrl)).length,
      scheduledPosts: posts.length,
    };

    res.json({ projects, stats });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { title, type, language, aiProvider } = req.body as Partial<ProjectDoc>;
    const now = new Date().toISOString();
    const project: ProjectDoc = {
      _id: uuid(),
      userId: req.userId!,
      title: title?.trim() || 'Untitled Short Project',
      type: type || 'long_to_short',
      status: 'draft',
      sourceType: type === 'ai_generated' ? 'ai_prompt' : 'upload',
      duration: 0,
      width: 1920,
      height: 1080,
      language: language || 'en',
      aiProvider: aiProvider || 'gemini',
      transcript: [],
      silenceBoundaries: [],
      sceneBoundaries: [],
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.projects.create(project);
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

// Creates a real demo project with an FFmpeg-generated 45s multi-scene MP4 so users can test everything immediately
router.post('/demo', async (req: AuthRequest, res, next) => {
  try {
    const projectId = uuid();
    const filename = `demo-${projectId}.mp4`;
    const filePath = path.join(env.uploadsDir, filename);
    await createSampleDemoVideo(filePath);
    const info = await probeVideo(filePath);

    const now = new Date().toISOString();
    const project: ProjectDoc = {
      _id: projectId,
      userId: req.userId!,
      title: 'Creator Consistency Masterclass (Demo)',
      type: 'long_to_short',
      status: 'processing',
      sourceType: 'demo',
      videoPath: filePath,
      videoUrl: `/uploads/${filename}`,
      duration: info.duration,
      width: info.width,
      height: info.height,
      language: (req.body?.language as 'en' | 'hi') || 'en',
      aiProvider: (req.body?.aiProvider as ProjectDoc['aiProvider']) || 'gemini',
      transcript: [],
      silenceBoundaries: [],
      sceneBoundaries: [],
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.projects.create(project);
    const job = await enqueueJob(req.userId!, projectId, 'transcribe_and_clip', 'Analyzing demo video...');
    res.status(201).json({ project, job });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.id));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const clips = await dbStore.clips.findAll({ projectId: project._id });
    const editConfig = await dbStore.editConfigs.findOne({ projectId: project._id });
    res.json({ project, clips, editConfig });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const existing = await dbStore.projects.findById(String(req.params.id));
    if (!existing || existing.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const { title, language, aiProvider } = req.body as Partial<ProjectDoc>;
    const updated = await dbStore.projects.updateById(existing._id, {
      ...(title !== undefined ? { title } : {}),
      ...(language !== undefined ? { language } : {}),
      ...(aiProvider !== undefined ? { aiProvider } : {}),
    });
    res.json({ project: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/duplicate', async (req: AuthRequest, res, next) => {
  try {
    const existing = await dbStore.projects.findById(String(req.params.id));
    if (!existing || existing.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const now = new Date().toISOString();
    const copy: ProjectDoc = {
      ...existing,
      _id: uuid(),
      title: `${existing.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    await dbStore.projects.create(copy);
    res.status(201).json({ project: copy });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const existing = await dbStore.projects.findById(String(req.params.id));
    if (!existing || existing.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    await dbStore.clips.deleteMany({ projectId: existing._id });
    await dbStore.editConfigs.deleteMany({ projectId: existing._id });
    await dbStore.projects.deleteById(existing._id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/upload', uploadVideoMiddleware.single('video'), async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.id));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No video file uploaded' });
      return;
    }

    const info = await probeVideo(req.file.path);
    const updated = await dbStore.projects.updateById(project._id, {
      status: 'processing',
      sourceType: 'upload',
      videoPath: req.file.path,
      videoUrl: `/uploads/${req.file.filename}`,
      duration: info.duration,
      width: info.width,
      height: info.height,
      fileSize: req.file.size,
    });

    const job = await enqueueJob(req.userId!, project._id, 'transcribe_and_clip', 'Queued for analysis');
    res.json({ project: updated, job });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/import-youtube', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.id));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const { url, authorized, targetDuration, storyStitch } = req.body as {
      url?: string;
      authorized?: boolean;
      targetDuration?: number;
      storyStitch?: boolean;
    };
    if (!url || !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
      res.status(400).json({ error: 'Please provide a valid YouTube URL.' });
      return;
    }
    if (!authorized) {
      res.status(400).json({
        error: 'Please confirm you own or have permission to repurpose this YouTube video.',
      });
      return;
    }

    const updated = await dbStore.projects.updateById(project._id, {
      status: 'processing',
      sourceType: 'youtube',
      sourceUrl: url,
      videoPath: undefined,
      videoUrl: undefined,
      transcript: [],
    });

    const job = await enqueueJob(
      req.userId!,
      project._id,
      'transcribe_and_clip',
      'Downloading YouTube video...',
      { youtubeUrl: url, targetDuration: targetDuration || 30, storyStitch: Boolean(storyStitch) }
    );
    res.json({
      project: updated,
      job,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/analyze', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.id));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!project.videoPath) {
      res.status(400).json({ error: 'Upload a video before running AI clip analysis.' });
      return;
    }

    const { aiProvider, language, targetDuration, storyStitch } = req.body as {
      aiProvider?: ProjectDoc['aiProvider'];
      language?: 'en' | 'hi';
      targetDuration?: number;
      storyStitch?: boolean;
    };

    await dbStore.projects.updateById(project._id, {
      status: 'processing',
      ...(aiProvider ? { aiProvider } : {}),
      ...(language ? { language } : {}),
    });

    const job = await enqueueJob(
      req.userId!,
      project._id,
      'transcribe_and_clip',
      `Analyzing logical moments (${targetDuration || 30}s target)...`,
      { targetDuration: targetDuration || 30, storyStitch: Boolean(storyStitch), reanalyze: true }
    );
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

export default router;
