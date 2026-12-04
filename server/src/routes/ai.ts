import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env.js';
import { enqueueJob } from '../config/queue.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { uploadAssetMiddleware } from '../middleware/upload.js';
import { dbStore } from '../models/store.js';
import {
  generateClipMetadata,
  generateScriptAndStoryboard,
} from '../services/ai/aiProvider.js';
import type { AiProvider, PlatformTarget, ProjectDoc, StoryboardScene } from '../types/models.js';

const router = Router();
router.use(requireAuth);

router.get('/providers', (_req, res) => {
  res.json({
    providers: [
      { id: 'gemini', name: 'Google Gemini', configured: Boolean(env.geminiApiKey) },
      { id: 'openai', name: 'OpenAI GPT', configured: Boolean(env.openaiApiKey) },
      { id: 'claude', name: 'Anthropic Claude', configured: Boolean(env.anthropicApiKey) },
    ],
    ttsConfigured: Boolean(env.elevenlabsApiKey || env.openaiApiKey),
  });
});

router.post('/storyboard', async (req: AuthRequest, res, next) => {
  try {
    const { prompt, durationSec, provider, language } = req.body as {
      prompt?: string;
      durationSec?: number;
      provider?: AiProvider;
      language?: 'en' | 'hi';
    };

    if (!prompt || prompt.trim().length < 5) {
      res.status(400).json({ error: 'Please enter a descriptive prompt (at least 5 characters).' });
      return;
    }

    const result = await generateScriptAndStoryboard({
      provider: provider || 'gemini',
      prompt: prompt.trim(),
      durationSec: Number(durationSec || 30),
      language: language || 'en',
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/upload-asset', uploadAssetMiddleware.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No asset file uploaded' });
    return;
  }
  res.json({
    url: `/uploads/${req.file.filename}`,
    path: req.file.path,
    mimetype: req.file.mimetype,
    filename: req.file.originalname,
  });
});

router.post('/generate-video', async (req: AuthRequest, res, next) => {
  try {
    const { title, prompt, script, scenes, provider, language } = req.body as {
      title?: string;
      prompt?: string;
      script?: string;
      scenes?: StoryboardScene[];
      provider?: AiProvider;
      language?: 'en' | 'hi';
    };

    if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ error: 'Storyboard scenes are required to render a video.' });
      return;
    }

    const now = new Date().toISOString();
    const project: ProjectDoc = {
      _id: uuid(),
      userId: req.userId!,
      title: title?.trim() || prompt?.slice(0, 48) || 'AI Short Video',
      type: 'ai_generated',
      status: 'processing',
      sourceType: 'ai_prompt',
      prompt,
      script,
      storyboard: scenes,
      duration: scenes.reduce((a, s) => a + (s.duration || 5), 0),
      width: 720,
      height: 1280,
      language: language || 'en',
      aiProvider: provider || 'gemini',
      transcript: [],
      silenceBoundaries: [],
      sceneBoundaries: [],
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.projects.create(project);
    const job = await enqueueJob(req.userId!, project._id, 'generate_ai_video', 'Rendering storyboard with FFmpeg...');
    res.status(201).json({ project, job });
  } catch (err) {
    next(err);
  }
});

router.post('/metadata', async (req: AuthRequest, res, next) => {
  try {
    const { provider, title, transcriptExcerpt, platform } = req.body as {
      provider?: AiProvider;
      title?: string;
      transcriptExcerpt?: string;
      platform?: PlatformTarget;
    };

    const result = await generateClipMetadata({
      provider: provider || 'gemini',
      title: title || 'Short Clip',
      transcriptExcerpt: transcriptExcerpt || '',
      platform: platform || 'youtube_shorts',
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
