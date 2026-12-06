import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { dbStore } from '../models/store.js';
import type { EditConfigDoc } from '../types/models.js';

const router = Router();
router.use(requireAuth);

router.get('/review', async (req: AuthRequest, res, next) => {
  try {
    const [clips, projects] = await Promise.all([
      dbStore.clips.findAll({ userId: req.userId, status: 'review' }),
      dbStore.projects.findAll({ userId: req.userId }),
    ]);
    const projectMap = new Map(projects.map((p) => [p._id, p]));
    const items = clips
      .map((clip) => {
        const project = projectMap.get(clip.projectId);
        return {
          ...clip,
          videoUrl: clip.exportedUrl || project?.videoUrl || '',
          projectTitle: project?.title || 'Untitled Project',
          transcript: project?.transcript || [],
        };
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
    res.json({ clips: items });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req: AuthRequest, res, next) => {
  try {
    const clip = await dbStore.clips.findById(String(req.params.id));
    if (!clip || clip.userId !== req.userId) {
      res.status(404).json({ error: 'Clip not found' });
      return;
    }
    const { status } = req.body as { status?: 'suggested' | 'review' };
    if (status !== 'review' && status !== 'suggested') {
      res.status(400).json({ error: 'status must be "review" or "suggested".' });
      return;
    }
    const updated = await dbStore.clips.updateById(clip._id, { status });
    res.json({ clip: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/project/:projectId', async (req: AuthRequest, res, next) => {
  try {
    const project = await dbStore.projects.findById(String(req.params.projectId));
    if (!project || project.userId !== req.userId) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const clips = await dbStore.clips.findAll({ projectId: project._id });
    res.json({ clips });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const clip = await dbStore.clips.findById(String(req.params.id));
    if (!clip || clip.userId !== req.userId) {
      res.status(404).json({ error: 'Clip not found' });
      return;
    }
    const { startTime, endTime, title, hook, description } = req.body as Partial<typeof clip>;
    const nextStart = startTime ?? clip.startTime;
    const nextEnd = endTime ?? clip.endTime;
    const updated = await dbStore.clips.updateById(clip._id, {
      ...(startTime !== undefined ? { startTime } : {}),
      ...(endTime !== undefined ? { endTime } : {}),
      ...(title !== undefined ? { title } : {}),
      ...(hook !== undefined ? { hook } : {}),
      ...(description !== undefined ? { description } : {}),
      duration: Number(Math.max(1, nextEnd - nextStart).toFixed(2)),
    });
    res.json({ clip: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/open-in-editor', async (req: AuthRequest, res, next) => {
  try {
    const clip = await dbStore.clips.findById(String(req.params.id));
    if (!clip || clip.userId !== req.userId) {
      res.status(404).json({ error: 'Clip not found' });
      return;
    }
    const project = await dbStore.projects.findById(clip.projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    await dbStore.clips.updateById(clip._id, { status: 'editing' });

    const clipCaptions = project.transcript.filter(
      (seg) => seg.end > clip.startTime && seg.start < clip.endTime
    );

    const videoItems =
      clip.isStitched && clip.segments && clip.segments.length > 0
        ? (() => {
            let cursor = 0;
            return clip.segments.map((seg, idx) => {
              const dur = Math.max(1, Number((seg.endTime - seg.startTime).toFixed(2)));
              const item = {
                id: uuid(),
                type: 'video' as const,
                track: 'video' as const,
                label: `${seg.role.toUpperCase()}: ${seg.text.slice(0, 28)}`,
                startTime: cursor,
                duration: dur,
                trimStart: seg.startTime,
                trimEnd: seg.endTime,
                src: project.videoUrl,
                volume: 1,
                speed: 1,
                transition: (idx > 0 ? 'fade' : 'none') as 'fade' | 'none',
              };
              cursor = Number((cursor + dur).toFixed(2));
              return item;
            });
          })()
        : [
            {
              id: uuid(),
              type: 'video' as const,
              track: 'video' as const,
              label: clip.title,
              startTime: 0,
              duration: clip.duration,
              trimStart: clip.startTime,
              trimEnd: clip.endTime,
              src: project.videoUrl,
              volume: 1,
              speed: 1,
              transition: 'fade' as const,
            },
          ];

    const existing = await dbStore.editConfigs.findOne({ projectId: project._id });
    const configPayload: EditConfigDoc = {
      _id: existing?._id || uuid(),
      projectId: project._id,
      clipId: clip._id,
      userId: req.userId!,
      aspectRatio: existing?.aspectRatio || '9:16',
      cropMode: existing?.cropMode || 'blur_bg',
      cropOffsetX: existing?.cropOffsetX ?? 0.5,
      cropOffsetY: existing?.cropOffsetY ?? 0.5,
      cropZoom: existing?.cropZoom ?? 1,
      fitBehavior: existing?.fitBehavior || 'contain',
      quality: existing?.quality || '1080p',
      targetPlatform: existing?.targetPlatform || clip.suggestedPlatform || 'youtube_shorts',
      playbackSpeed: existing?.playbackSpeed ?? 1,
      masterVolume: existing?.masterVolume ?? 1,
      bgMusicVolume: existing?.bgMusicVolume ?? 0.2,
      videoEffects: existing?.videoEffects,
      motion: existing?.motion,
      audioEffects: existing?.audioEffects,
      splitConfig: existing?.splitConfig,
      ambientConfig: existing?.ambientConfig,
      items: videoItems,
      captions: clipCaptions,
      captionStyle: existing?.captionStyle || {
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
        title: clip.title,
        description: clip.description,
        hashtags: ['#Shorts', '#Reels', '#cliX'],
        keywords: [clip.category, 'short video'],
        hook: clip.hook,
        cta: 'Follow for more!',
      },
      updatedAt: new Date().toISOString(),
    };

    if (existing) {
      await dbStore.editConfigs.updateById(existing._id, configPayload);
    } else {
      await dbStore.editConfigs.create(configPayload);
    }

    res.json({ editConfig: configPayload, projectId: project._id });
  } catch (err) {
    next(err);
  }
});

export default router;
