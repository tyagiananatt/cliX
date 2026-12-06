import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { dbStore } from '../models/store.js';
import { generateClipMetadata } from '../services/ai/aiProvider.js';
import { exportEditedVideo } from '../services/video/ffmpegService.js';
import {
  isYouTubeOAuthConfigured,
  uploadVideoToYouTube,
} from '../services/video/youtubeUploadService.js';
import type { PlatformTarget, ScheduledPostDoc } from '../types/models.js';

const router = Router();
router.use(requireAuth);

function resolveLocalMediaPath(mediaUrl: string): string {
  if (mediaUrl.startsWith('/exports/')) {
    return path.join(env.exportsDir, path.basename(mediaUrl));
  }
  if (mediaUrl.startsWith('/uploads/')) {
    return path.join(env.uploadsDir, path.basename(mediaUrl));
  }
  return mediaUrl;
}

/**
 * Ensures a clip has a rendered 9:16 MP4 on disk and returns both its URL and local path.
 */
async function ensureClipMp4(
  projectId: string,
  clipId: string | undefined,
  fallbackVideoUrl: string,
  forceRender = false
): Promise<{ videoUrl: string; localPath: string }> {
  let finalVideoUrl = fallbackVideoUrl;
  if (clipId) {
    const [clip, proj, editConfig] = await Promise.all([
      dbStore.clips.findById(clipId),
      dbStore.projects.findById(projectId),
      dbStore.editConfigs.findOne({ projectId }),
    ]);

    const existingPath = clip?.exportedUrl ? resolveLocalMediaPath(clip.exportedUrl) : '';
    const hasValidExport = Boolean(clip?.exportedUrl && existingPath && fs.existsSync(existingPath));
    const settingsUpdatedAfterExport = Boolean(
      editConfig?.updatedAt &&
        clip?.updatedAt &&
        editConfig.updatedAt > clip.updatedAt
    );

    if (clip && proj?.videoPath && (forceRender || !hasValidExport || settingsUpdatedAfterExport)) {
      const outName = `reel-${clip._id}-${Date.now()}.mp4`;
      const outPath = path.join(env.exportsDir, outName);
      const clipCaptions = proj.transcript.filter(
        (s) => s.end > clip.startTime && s.start < clip.endTime
      );
      await exportEditedVideo({
        inputVideoPath: proj.videoPath,
        outPath,
        startTime: clip.startTime,
        endTime: clip.endTime,
        aspectRatio: editConfig?.aspectRatio || '9:16',
        cropMode: editConfig?.cropMode || 'blur_bg',
        cropOffsetX: editConfig?.cropOffsetX ?? 0.5,
        cropOffsetY: editConfig?.cropOffsetY ?? 0.5,
        cropZoom: editConfig?.cropZoom ?? 1,
        fitBehavior: editConfig?.fitBehavior || 'contain',
        quality: editConfig?.quality || '1080p',
        playbackSpeed: editConfig?.playbackSpeed ?? 1,
        masterVolume: editConfig?.masterVolume ?? 1,
        bgMusicVolume: editConfig?.bgMusicVolume ?? 0,
        captions: clipCaptions.length > 0 ? clipCaptions : editConfig?.captions || [],
        captionStyle: editConfig?.captionStyle || {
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
        videoEffects: editConfig?.videoEffects,
        motion: editConfig?.motion,
        audioEffects: editConfig?.audioEffects,
        splitConfig: editConfig?.splitConfig,
        ambientConfig: editConfig?.ambientConfig,
      });
      finalVideoUrl = `/exports/${outName}`;
      await dbStore.clips.updateById(clip._id, {
        exportedUrl: finalVideoUrl,
        ...(clip.status === 'suggested' ? { status: 'exported' } : {}),
      });
    } else if (clip?.exportedUrl) {
      finalVideoUrl = clip.exportedUrl;
    }
  }
  return { videoUrl: finalVideoUrl, localPath: resolveLocalMediaPath(finalVideoUrl) };
}

router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const [posts, clips, projects] = await Promise.all([
      dbStore.scheduledPosts.findAll({ userId: req.userId }),
      dbStore.clips.findAll({ userId: req.userId }),
      dbStore.projects.findAll({ userId: req.userId }),
    ]);
    const projectMap = new Map(projects.map((p) => [p._id, p]));
    const reelClips = clips
      .map((c) => {
        const proj = projectMap.get(c.projectId);
        if (!proj?.videoUrl) return null;
        return {
          ...c,
          videoUrl: c.exportedUrl || proj.videoUrl,
          projectTitle: proj.title,
          transcript: proj.transcript,
        };
      })
      .filter(Boolean);

    const igConfigured = Boolean(env.igUserId && env.igAccessToken && env.publicBaseUrl);
    res.json({ posts, reelClips, demoMode: !igConfigured, igConfigured });
  } catch (err) {
    next(err);
  }
});

// 1-Click Instagram Reel Publish (uses official Instagram Graph API if configured; otherwise honest Demo Mode)
router.post('/publish-instagram-reel', async (req: AuthRequest, res, next) => {
  try {
    const { projectId, clipId, title, caption, videoUrl, igUserId, igAccessToken } =
      req.body as {
        projectId?: string;
        clipId?: string;
        title?: string;
        caption?: string;
        videoUrl?: string;
        igUserId?: string;
        igAccessToken?: string;
      };

    if (!projectId || !videoUrl) {
      res.status(400).json({ error: 'projectId and videoUrl are required.' });
      return;
    }

    // If publishing a specific Logical AI Clip that hasn't been rendered yet, render that exact cut clip first
    const { videoUrl: finalVideoUrl } = await ensureClipMp4(projectId, clipId, videoUrl);

    const userId = igUserId?.trim() || env.igUserId;
    const token = igAccessToken?.trim() || env.igAccessToken;
    const publicBase = env.publicBaseUrl.replace(/\/$/, '');
    const isPublicHttps = /^https:\/\//i.test(publicBase);
    const now = new Date().toISOString();

    if (userId && token && isPublicHttps) {
      const publicVideoUrl = finalVideoUrl.startsWith('http')
        ? finalVideoUrl
        : `${publicBase}${finalVideoUrl}`;
      const createRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(userId)}/media`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media_type: 'REELS',
            video_url: publicVideoUrl,
            caption: caption || title || 'Posted with cliX',
            access_token: token,
          }),
        }
      );

      const createData = (await createRes.json()) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createData.id) {
        const errMsg = createData.error?.message || 'Instagram Graph API container creation failed.';
        const failedPost: ScheduledPostDoc = {
          _id: uuid(),
          userId: req.userId!,
          projectId,
          clipId,
          title: title || 'Instagram Reel',
          description: caption || '',
          hashtags: ['#Reels'],
          platform: 'instagram_reels',
          scheduledFor: now,
          status: 'failed',
          videoUrl,
          errorMessage: errMsg,
          isDemoMode: false,
          createdAt: now,
          updatedAt: now,
        };
        await dbStore.scheduledPosts.create(failedPost);
        res.status(400).json({ error: errMsg, post: failedPost });
        return;
      }

      const publishRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(userId)}/media_publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: createData.id,
            access_token: token,
          }),
        }
      );
      const publishData = (await publishRes.json()) as { id?: string; error?: { message?: string } };
      if (!publishRes.ok || !publishData.id) {
        const errMsg = publishData.error?.message || 'Instagram Reel publish failed.';
        res.status(400).json({ error: errMsg });
        return;
      }

      const publishedPost: ScheduledPostDoc = {
        _id: uuid(),
        userId: req.userId!,
        projectId,
        clipId,
        title: title || 'Instagram Reel',
        description: caption || '',
        hashtags: ['#Reels'],
        platform: 'instagram_reels',
        scheduledFor: now,
        status: 'published',
        videoUrl,
        isDemoMode: false,
        createdAt: now,
        updatedAt: now,
      };
      await dbStore.scheduledPosts.create(publishedPost);
      res.status(201).json({ post: publishedPost, igMediaId: publishData.id, demoMode: false });
      return;
    }

    // Honest Demo Mode when Instagram Graph API credentials or public HTTPS URL are unavailable
    const demoPost: ScheduledPostDoc = {
      _id: uuid(),
      userId: req.userId!,
      projectId,
      clipId,
      title: title || 'Instagram Reel',
      description: caption || '',
      hashtags: ['#Reels', '#cliX'],
      platform: 'instagram_reels',
      scheduledFor: now,
      status: 'demo_scheduled',
      videoUrl: finalVideoUrl,
      isDemoMode: true,
      createdAt: now,
      updatedAt: now,
    };
    await dbStore.scheduledPosts.create(demoPost);
    res.status(201).json({
      post: demoPost,
      demoMode: true,
      notice:
        'Saved in Demo Mode (not published to live Instagram). Set IG_USER_ID, IG_ACCESS_TOKEN, and a public HTTPS PUBLIC_BASE_URL in .env to enable live Instagram Graph API publishing.',
    });
  } catch (err) {
    next(err);
  }
});

// 1-Click YouTube Short Publish (renders 9:16 MP4 if needed and uploads via YouTube Data API v3)
router.post('/publish-youtube-short', async (req: AuthRequest, res, next) => {
  try {
    const { projectId, clipId, title, description, hashtags, privacyStatus, videoUrl } =
      req.body as {
        projectId?: string;
        clipId?: string;
        title?: string;
        description?: string;
        hashtags?: string[];
        privacyStatus?: 'public' | 'unlisted' | 'private';
        videoUrl?: string;
      };

    if (!projectId || !videoUrl) {
      res.status(400).json({ error: 'projectId and videoUrl are required.' });
      return;
    }

    if (!isYouTubeOAuthConfigured()) {
      res.status(400).json({
        error: 'YouTube OAuth is not configured. Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in .env.',
      });
      return;
    }

    const user = await dbStore.users.findById(req.userId!);
    const refreshToken = user?.youtubeAuth?.refreshToken || env.youtubeRefreshToken;
    if (!refreshToken) {
      res.status(400).json({
        error: 'YouTube channel not connected yet. Click "Connect YouTube" first.',
      });
      return;
    }

    const { videoUrl: finalVideoUrl, localPath } = await ensureClipMp4(
      projectId,
      clipId,
      videoUrl,
      true
    );

    const [clip, proj] = await Promise.all([
      clipId ? dbStore.clips.findById(clipId) : Promise.resolve(null),
      dbStore.projects.findById(projectId),
    ]);
    const excerpt =
      clip?.transcriptExcerpt ||
      (proj?.transcript || [])
        .filter((s) => (clip ? s.end > clip.startTime && s.start < clip.endTime : true))
        .map((s) => s.text)
        .join(' ') ||
      description ||
      title ||
      '';

    const { metadata: seoMeta } = await generateClipMetadata({
      provider: proj?.aiProvider || 'gemini',
      title: title || clip?.title || proj?.title || 'cliX Short',
      transcriptExcerpt: excerpt,
      platform: 'youtube_shorts',
    });

    const finalTitle = seoMeta.title || title || 'cliX Short';
    const finalDescription = seoMeta.description || description || 'Created with cliX #Shorts';
    const finalTags = seoMeta.keywords?.length
      ? seoMeta.keywords
      : seoMeta.hashtags?.map((h) => h.replace(/^#/, '')) || ['Shorts', 'Viral', 'Trending'];
    const finalHashtags = seoMeta.hashtags?.length ? seoMeta.hashtags : hashtags || ['#Shorts', '#Viral'];

    const now = new Date().toISOString();

    try {
      const uploaded = await uploadVideoToYouTube({
        refreshToken,
        filePath: localPath,
        title: finalTitle,
        description: finalDescription,
        tags: finalTags,
        privacyStatus: privacyStatus || 'public',
      });

      const publishedPost: ScheduledPostDoc = {
        _id: uuid(),
        userId: req.userId!,
        projectId,
        clipId,
        title: finalTitle,
        description: `${finalDescription}\n${uploaded.youtubeUrl}`.trim(),
        hashtags: finalHashtags,
        platform: 'youtube_shorts',
        scheduledFor: now,
        status: 'published',
        videoUrl: finalVideoUrl,
        isDemoMode: false,
        createdAt: now,
        updatedAt: now,
      };
      await dbStore.scheduledPosts.create(publishedPost);
      res.status(201).json({
        post: publishedPost,
        youtubeVideoId: uploaded.videoId,
        youtubeUrl: uploaded.youtubeUrl,
      });
    } catch (uploadErr) {
      const errMsg = (uploadErr as Error).message || 'YouTube upload failed';
      const failedPost: ScheduledPostDoc = {
        _id: uuid(),
        userId: req.userId!,
        projectId,
        clipId,
        title: title || 'YouTube Short',
        description: errMsg,
        hashtags: hashtags || ['#Shorts'],
        platform: 'youtube_shorts',
        scheduledFor: now,
        status: 'failed',
        videoUrl: finalVideoUrl,
        isDemoMode: false,
        createdAt: now,
        updatedAt: now,
      };
      await dbStore.scheduledPosts.create(failedPost);
      res.status(502).json({ error: errMsg, post: failedPost });
    }
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const { projectId, clipId, title, description, hashtags, platform, scheduledFor, videoUrl } =
      req.body as Partial<ScheduledPostDoc>;

    if (!projectId || !title || !platform || !scheduledFor || !videoUrl) {
      res.status(400).json({ error: 'projectId, title, platform, scheduledFor, and videoUrl are required.' });
      return;
    }

    const now = new Date().toISOString();
    // Explicitly mark as demo_scheduled when official OAuth credentials are not connected
    const post: ScheduledPostDoc = {
      _id: uuid(),
      userId: req.userId!,
      projectId,
      clipId,
      title,
      description: description || '',
      hashtags: hashtags || [],
      platform,
      scheduledFor,
      status: 'demo_scheduled',
      videoUrl,
      isDemoMode: true,
      createdAt: now,
      updatedAt: now,
    };

    await dbStore.scheduledPosts.create(post);
    res.status(201).json({ post });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const post = await dbStore.scheduledPosts.findById(String(req.params.id));
    if (!post || post.userId !== req.userId) {
      res.status(404).json({ error: 'Scheduled post not found' });
      return;
    }
    await dbStore.scheduledPosts.deleteById(post._id);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.post('/connect-demo-account', async (req: AuthRequest, res, next) => {
  try {
    const { platform, handle } = req.body as { platform?: PlatformTarget; handle?: string };
    const user = await dbStore.users.findById(req.userId!);
    if (!user || !platform) {
      res.status(400).json({ error: 'Invalid user or platform' });
      return;
    }

    const filtered = user.connectedAccounts.filter((a) => a.platform !== platform);
    filtered.push({
      platform,
      handle: handle?.trim() || `@creator_${platform}`,
      connectedAt: new Date().toISOString(),
      isDemo: true,
    });

    const updated = await dbStore.users.updateById(user._id, { connectedAccounts: filtered });
    res.json({ connectedAccounts: updated?.connectedAccounts || filtered });
  } catch (err) {
    next(err);
  }
});

export default router;
