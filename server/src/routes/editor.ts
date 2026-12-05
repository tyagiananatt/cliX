import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { enqueueJob } from '../config/queue.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { dbStore } from '../models/store.js';
import type { EditConfigDoc } from '../types/models.js';

const router = Router();
router.use(requireAuth);

router.get('/:projectId', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.projectId));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    let editConfig = await dbStore.editConfigs.findOne({ projectId: project._id });
    if (!editConfig) {
      editConfig = {
        _id: uuid(),
        projectId: project._id,
        userId: req.userId!,
        aspectRatio: '9:16',
        cropMode: 'blur_bg',
        cropOffsetX: 0.5,
        quality: '1080p',
        targetPlatform: 'youtube_shorts',
        playbackSpeed: 1,
        masterVolume: 1,
        bgMusicVolume: 0.2,
        items: project.videoUrl
          ? [
              {
                id: uuid(),
                type: 'video',
                track: 'video',
                label: project.title,
                startTime: 0,
                duration: project.duration || 30,
                trimStart: 0,
                trimEnd: project.duration || 30,
                src: project.videoUrl,
                volume: 1,
                speed: 1,
                transition: 'none',
              },
            ]
          : [],
        captions: project.transcript || [],
        captionStyle: {
          template: 'hormozi',
          fontFamily: 'Inter',
          fontSize: 28,
          color: '#FFFFFF',
          highlightColor: '#FACC15',
          bgColor: 'rgba(0,0,0,0.65)',
          position: 'bottom',
          animation: 'word-pop',
          enabled: true,
        },
        metadata: {
          title: project.title,
          description: '',
          hashtags: ['#Shorts', '#Reels', '#ClipForgeAI'],
          keywords: ['short video'],
          hook: '',
          cta: 'Follow for more!',
        },
        updatedAt: new Date().toISOString(),
      };
      await dbStore.editConfigs.create(editConfig);
    }

    res.json({ project, editConfig });
  } catch (err) {
    next(err);
  }
});

router.put('/:projectId', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.projectId));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const existing = await dbStore.editConfigs.findOne({ projectId: project._id });
    const patch = req.body as Partial<EditConfigDoc>;

    if (existing) {
      const updated = await dbStore.editConfigs.updateById(existing._id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      res.json({ editConfig: updated });
    } else {
      const created: EditConfigDoc = {
        _id: uuid(),
        projectId: project._id,
        userId: req.userId!,
        aspectRatio: patch.aspectRatio || '9:16',
        cropMode: patch.cropMode || 'blur_bg',
        cropOffsetX: patch.cropOffsetX ?? 0.5,
        quality: patch.quality || '1080p',
        targetPlatform: patch.targetPlatform || 'youtube_shorts',
        playbackSpeed: patch.playbackSpeed ?? 1,
        masterVolume: patch.masterVolume ?? 1,
        bgMusicVolume: patch.bgMusicVolume ?? 0.2,
        items: patch.items || [],
        captions: patch.captions || [],
        captionStyle: patch.captionStyle || {
          template: 'hormozi',
          fontFamily: 'Inter',
          fontSize: 28,
          color: '#FFFFFF',
          highlightColor: '#FACC15',
          bgColor: 'rgba(0,0,0,0.65)',
          position: 'bottom',
          animation: 'word-pop',
          enabled: true,
        },
        metadata: patch.metadata || {
          title: project.title,
          description: '',
          hashtags: [],
          keywords: [],
          hook: '',
          cta: '',
        },
        updatedAt: new Date().toISOString(),
      };
      await dbStore.editConfigs.create(created);
      res.json({ editConfig: created });
    }
  } catch (err) {
    next(err);
  }
});

router.post('/:projectId/export', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.projectId));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const job = await enqueueJob(req.userId!, project._id, 'export_video', 'Queued for FFmpeg export...');
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

export default router;
