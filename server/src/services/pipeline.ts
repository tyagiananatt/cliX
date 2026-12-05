import path from 'path';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env.js';
import { registerJobHandler } from '../config/queue.js';
import { dbStore } from '../models/store.js';
import {
  detectSceneBoundaries,
  detectSilenceBoundaries,
  exportEditedVideo,
  extractAudio,
  generateThumbnail,
  probeVideo,
  renderStoryboardVideo,
} from './video/ffmpegService.js';
import { transcribeVideoAudio } from './transcription/transcriptionService.js';
import { generateLogicalClips } from './ai/aiProvider.js';
import {
  downloadYouTubeVideo,
  extractYouTubeVideoId,
  fetchYouTubeTranscript,
} from './video/youtubeService.js';
import type { ClipDoc, EditConfigDoc } from '../types/models.js';

export function initVideoPipelineWorkers(): void {
  registerJobHandler('transcribe_and_clip', async (job, updateProgress) => {
    let project = await dbStore.projects.findById(job.projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    let ytTranscript: typeof project.transcript = [];
    const youtubeUrl = (job.payload?.youtubeUrl as string) || project.sourceUrl;

    if (project.sourceType === 'youtube' && youtubeUrl && !project.videoPath) {
      await updateProgress(10, 'Downloading YouTube video (free yt-dlp)...');
      const filename = `yt-${project._id}.mp4`;
      const outPath = path.join(env.uploadsDir, filename);
      const { title } = await downloadYouTubeVideo(youtubeUrl, outPath);

      await updateProgress(25, 'Fetching real YouTube transcript...');
      const videoId = extractYouTubeVideoId(youtubeUrl);
      if (videoId) {
        ytTranscript = await fetchYouTubeTranscript(videoId, project.language || 'en');
      }

      project = (await dbStore.projects.updateById(project._id, {
        title,
        videoPath: outPath,
        videoUrl: `/uploads/${filename}`,
      }))!;
    }

    if (!project.videoPath) {
      throw new Error('Source video not found');
    }

    const hasCachedAnalysis =
      project.duration > 0 &&
      Array.isArray(project.silenceBoundaries) &&
      Array.isArray(project.sceneBoundaries) &&
      (project.silenceBoundaries.length > 0 || project.sceneBoundaries.length > 0 || project.transcript.length > 0);

    let info = {
      duration: project.duration,
      width: project.width,
      height: project.height,
      hasAudio: Boolean(project.audioPath),
    };
    let extracted: string | null = project.audioPath || null;
    let silenceBoundaries = project.silenceBoundaries || [];
    let sceneBoundaries = project.sceneBoundaries || [];
    let thumbnailUrl = project.thumbnailUrl;

    if (!hasCachedAnalysis) {
      await updateProgress(35, 'Probing video metadata...');
      info = await probeVideo(project.videoPath);

      await updateProgress(48, 'Extracting audio & detecting natural pauses...');
      const audioPath = path.join(env.uploadsDir, `${project._id}.wav`);
      extracted = await extractAudio(project.videoPath, audioPath);
      silenceBoundaries = await detectSilenceBoundaries(project.videoPath);
      sceneBoundaries = await detectSceneBoundaries(project.videoPath);

      const thumbName = `thumb-${project._id}.jpg`;
      const thumbPath = path.join(env.uploadsDir, thumbName);
      try {
        await generateThumbnail(project.videoPath, thumbPath, Math.min(2, info.duration / 3));
        thumbnailUrl = `/uploads/${thumbName}`;
      } catch {
        // ignore thumbnail failure
      }
    } else {
      await updateProgress(55, 'Reusing cached audio & pause analysis...');
    }

    let segments = ytTranscript.length > 0 ? ytTranscript : project.transcript;
    let source = ytTranscript.length > 0 ? 'youtube-transcript-api' : 'existing-transcript';

    const looksLikeDemoFallback =
      project.sourceType !== 'demo' &&
      Array.isArray(segments) &&
      segments.length > 0 &&
      (segments[0].text.includes('90% of creators quit') ||
        segments[0].text.includes('शुरुआती तीन महीनों'));

    if (!segments || segments.length === 0 || looksLikeDemoFallback) {
      await updateProgress(62, 'Transcribing real voice with AI Whisper...');
      if (!extracted && project.videoPath) {
        const audioPath = path.join(env.uploadsDir, `${project._id}.wav`);
        extracted = await extractAudio(project.videoPath, audioPath);
      }
      const tr = await transcribeVideoAudio({
        audioPath: extracted,
        duration: info.duration,
        language: project.language || 'en',
      });
      segments = tr.segments;
      source = tr.source;
    }

    await updateProgress(80, 'AI analyzing narrative arcs for logical clips...');
    const targetDuration = Number(job.payload?.targetDuration || 30);
    const storyStitch = Boolean(job.payload?.storyStitch);
    const isReanalyze = Boolean(job.payload?.reanalyze);
    const existingClips = await dbStore.clips.findAll({ projectId: project._id });
    const excludeRanges = isReanalyze
      ? existingClips.map((c) => ({
          startTime: c.startTime,
          endTime: c.endTime,
        }))
      : [];

    const { clips: suggested, usedProvider } = await generateLogicalClips({
      provider: project.aiProvider || 'gemini',
      transcript: segments,
      silenceBoundaries,
      sceneBoundaries,
      videoDuration: info.duration,
      targetDuration,
      language: project.language || 'en',
      storyStitch,
      excludeRanges,
    });

    await dbStore.projects.updateById(project._id, {
      status: 'ready',
      duration: info.duration,
      width: info.width,
      height: info.height,
      audioPath: extracted || undefined,
      thumbnailUrl,
      transcript: segments,
      silenceBoundaries,
      sceneBoundaries,
    });

    // Replace all previous non-review clips for this project (keep clips marked for Review)
    for (const old of existingClips) {
      if (old.status !== 'review') {
        await dbStore.clips.deleteById(old._id);
      }
    }

    const now = new Date().toISOString();
    const createdClips: ClipDoc[] = [];
    for (const c of suggested) {
      const clipDoc: ClipDoc = {
        _id: uuid(),
        projectId: project._id,
        userId: project.userId,
        startTime: c.startTime,
        endTime: c.endTime,
        duration: c.duration,
        title: c.title,
        description: c.description,
        hook: c.hook,
        reason: c.reason,
        suggestedPlatform: c.suggestedPlatform,
        category: c.category,
        engagementScore: c.engagementScore,
        transcriptExcerpt: c.transcriptExcerpt,
        isStitched: c.isStitched,
        segments: c.segments,
        status: 'suggested',
        createdAt: now,
        updatedAt: now,
      };
      await dbStore.clips.create(clipDoc);
      createdClips.push(clipDoc);
    }

    return {
      transcriptSource: source,
      aiProvider: usedProvider,
      clipCount: createdClips.length,
    };
  });

  registerJobHandler('export_video', async (job, updateProgress) => {
    const project = await dbStore.projects.findById(job.projectId);
    if (!project || !project.videoPath) {
      throw new Error('Project video not found for export');
    }

    const editConfig = await dbStore.editConfigs.findOne({ projectId: project._id });
    if (!editConfig) {
      throw new Error('Editor configuration not found');
    }

    await updateProgress(25, 'Preparing FFmpeg render graph...');
    const primaryVideoItem = editConfig.items.find((i) => i.type === 'video');
    const startTime = primaryVideoItem?.trimStart ?? 0;
    const endTime =
      primaryVideoItem && primaryVideoItem.duration > 0
        ? startTime + primaryVideoItem.duration
        : project.duration || 30;

    const outFilename = `export-${project._id}-${Date.now()}.mp4`;
    const outPath = path.join(env.exportsDir, outFilename);

    await updateProgress(55, `Rendering ${editConfig.aspectRatio} ${editConfig.quality} MP4...`);
    await exportEditedVideo({
      inputVideoPath: project.videoPath,
      outPath,
      startTime,
      endTime,
      aspectRatio: editConfig.aspectRatio,
      cropMode: editConfig.cropMode,
      cropOffsetX: editConfig.cropOffsetX,
      cropOffsetY: editConfig.cropOffsetY,
      cropZoom: editConfig.cropZoom,
      fitBehavior: editConfig.fitBehavior,
      ambientConfig: editConfig.ambientConfig,
      splitConfig: editConfig.splitConfig,
      quality: editConfig.quality,
      playbackSpeed: editConfig.playbackSpeed,
      masterVolume: editConfig.masterVolume,
      bgMusicPath: editConfig.bgMusicUrl
        ? path.join(env.rootDir, editConfig.bgMusicUrl.replace(/^\//, ''))
        : undefined,
      bgMusicVolume: editConfig.bgMusicVolume,
      captions: editConfig.captions,
      captionStyle: editConfig.captionStyle,
      videoEffects: editConfig.videoEffects,
      motion: editConfig.motion,
      audioEffects: editConfig.audioEffects,
    });

    const exportedUrl = `/exports/${outFilename}`;
    await dbStore.projects.updateById(project._id, {
      status: 'exported',
      exportedUrl,
    });

    if (editConfig.clipId) {
      await dbStore.clips.updateById(editConfig.clipId, {
        status: 'exported',
        exportedUrl,
      });
    }

    return { exportedUrl };
  });

  registerJobHandler('generate_ai_video', async (job, updateProgress) => {
    const project = await dbStore.projects.findById(job.projectId);
    if (!project || !project.storyboard || project.storyboard.length === 0) {
      throw new Error('Project storyboard not found');
    }

    await updateProgress(30, 'Assembling storyboard scenes...');
    const outFilename = `ai-short-${project._id}-${Date.now()}.mp4`;
    const outPath = path.join(env.exportsDir, outFilename);

    await updateProgress(65, 'Rendering short video with FFmpeg...');
    await renderStoryboardVideo({
      scenes: project.storyboard,
      outPath,
      aspectRatio: '9:16',
    });

    const info = await probeVideo(outPath);
    const videoUrl = `/exports/${outFilename}`;

    await dbStore.projects.updateById(project._id, {
      status: 'ready',
      videoPath: outPath,
      videoUrl,
      exportedUrl: videoUrl,
      duration: info.duration,
      width: info.width,
      height: info.height,
    });

    // Create default EditConfig so user can open it directly in the Editor
    const existingCfg = await dbStore.editConfigs.findOne({ projectId: project._id });
    if (!existingCfg) {
      const cfg: EditConfigDoc = {
        _id: uuid(),
        projectId: project._id,
        userId: project.userId,
        aspectRatio: '9:16',
        cropMode: 'smart_center',
        cropOffsetX: 0.5,
        quality: '1080p',
        targetPlatform: 'youtube_shorts',
        playbackSpeed: 1,
        masterVolume: 1,
        bgMusicVolume: 0.25,
        items: [
          {
            id: uuid(),
            type: 'video',
            track: 'video',
            label: project.title,
            startTime: 0,
            duration: info.duration,
            trimStart: 0,
            trimEnd: info.duration,
            src: videoUrl,
            volume: 1,
            speed: 1,
            transition: 'fade',
          },
        ],
        captions: project.storyboard.map((s, idx) => {
          const prevDur = project.storyboard!
            .slice(0, idx)
            .reduce((a, b) => a + (b.duration || 5), 0);
          return {
            id: `seg-${idx + 1}`,
            start: prevDur,
            end: prevDur + (s.duration || 5),
            text: s.captionText || s.narration,
            words: [],
          };
        }),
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
          description: project.script || '',
          hashtags: ['#Shorts', '#Reels', '#ClipForgeAI'],
          keywords: ['short video', 'ai video'],
          hook: project.storyboard[0]?.captionText || '',
          cta: 'Follow for more!',
        },
        updatedAt: new Date().toISOString(),
      };
      await dbStore.editConfigs.create(cfg);
    }

    return { videoUrl };
  });
}
