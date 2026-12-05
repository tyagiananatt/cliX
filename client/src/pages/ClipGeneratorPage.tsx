import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Upload,
  Youtube,
  Sparkles,
  Scissors,
  Clock,
  Wand2,
  Loader2,
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  BookmarkCheck,
} from 'lucide-react';
import { apiFetch, uploadFileWithProgress } from '../services/api';
import { toast } from '../store/toastStore';
import { BoundedClipPlayer } from '../components/clips/BoundedClipPlayer';
import type { AiProvider, Clip, Job, Project } from '../types';

export const ClipGeneratorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialProjectId = searchParams.get('project');

  const [project, setProject] = useState<Project | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [aiProvider, setAiProvider] = useState<AiProvider>('gemini');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [targetDuration, setTargetDuration] = useState<number>(30);
  const [storyStitch, setStoryStitch] = useState<boolean>(true);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [ytAuthorized, setYtAuthorized] = useState(false);

  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [ytStatus, setYtStatus] = useState<{
    configured: boolean;
    connected: boolean;
    channelTitle: string | null;
  }>({ configured: false, connected: false, channelTitle: null });
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');
  const [postingClipId, setPostingClipId] = useState<string | null>(null);
  const [postedYtUrls, setPostedYtUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isJobRunning = Boolean(
    activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing')
  );

  const loadProject = async (id: string) => {
    try {
      const res = await apiFetch<{ project: Project; clips: Clip[] }>(`/projects/${id}`);
      setProject(res.project);
      setClips(res.clips.filter((c) => c.status !== 'review'));
      setAiProvider(res.project.aiProvider);
      setLanguage(res.project.language);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    if (initialProjectId) {
      void loadProject(initialProjectId);
    }
    void apiFetch<{ configured: boolean; connected: boolean; channelTitle: string | null }>(
      '/youtube/status'
    )
      .then((res) => setYtStatus(res))
      .catch(() => {});
  }, [initialProjectId]);

  useEffect(() => {
    if (!activeJob || activeJob.status === 'completed' || activeJob.status === 'failed') return;
    const jobId = activeJob._id;
    const timer = setInterval(async () => {
      try {
        const res = await apiFetch<{ job: Job }>(`/jobs/${jobId}`);
        setActiveJob(res.job);
        if (res.job.status === 'completed') {
          clearInterval(timer);
          await loadProject(res.job.projectId);
          const count = Number((res.job.result as { clipCount?: number } | undefined)?.clipCount || 0);
          if (count > 0) {
            const msg = `Ready! Generated ${count} logical clips across the video.`;
            setNotice(msg);
            toast.success(msg);
          } else {
            toast.success('Video analysis complete!');
          }
        } else if (res.job.status === 'failed') {
          clearInterval(timer);
          setError(res.job.error || 'Processing failed');
        }
      } catch (err) {
        clearInterval(timer);
        setError((err as Error).message || 'Lost connection while checking job status.');
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [activeJob?._id, activeJob?.status]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');

    const validTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];
    if (!validTypes.includes(file.type)) {
      setError('Unsupported file type. Please upload MP4, MOV, or WebM.');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      setError('File exceeds 500MB limit.');
      return;
    }

    try {
      setUploadPct(1);
      const { project: created } = await apiFetch<{ project: Project }>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: file.name.replace(/\.[^.]+$/, ''),
          type: 'long_to_short',
          language,
          aiProvider,
        }),
      });
      setSearchParams({ project: created._id });

      const res = await uploadFileWithProgress<{ project: Project; job: Job }>(
        `/projects/${created._id}/upload`,
        file,
        'video',
        (pct) => setUploadPct(pct)
      );
      setUploadPct(null);
      setProject(res.project);
      setActiveJob(res.job);
    } catch (err) {
      setUploadPct(null);
      setError((err as Error).message);
    }
  };

  const handleYoutubeImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const { project: created } = await apiFetch<{ project: Project }>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: 'YouTube Import Project',
          type: 'long_to_short',
          language,
          aiProvider,
        }),
      });
      setSearchParams({ project: created._id });

      const res = await apiFetch<{ project: Project; job: Job; notice?: string }>(
        `/projects/${created._id}/import-youtube`,
        {
          method: 'POST',
          body: JSON.stringify({ url: youtubeUrl, authorized: ytAuthorized, targetDuration, storyStitch }),
        }
      );
      setProject(res.project);
      setActiveJob(res.job);
      if (res.notice) setNotice(res.notice);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRunDemo = async () => {
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ project: Project; job: Job }>('/projects/demo', {
        method: 'POST',
        body: JSON.stringify({ aiProvider, language }),
      });
      setSearchParams({ project: res.project._id });
      setProject(res.project);
      setActiveJob(res.job);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleReanalyze = async () => {
    if (!project || isReanalyzing || isJobRunning) return;
    setError('');
    setNotice('Clearing previous clips and finding completely new reels across the video...');
    setClips([]);
    setIsReanalyzing(true);
    toast.info('Re-analyzing video for fresh, non-overlapping clips...');
    try {
      const res = await apiFetch<{ job: Job }>(`/projects/${project._id}/analyze`, {
        method: 'POST',
        body: JSON.stringify({ aiProvider, language, targetDuration, storyStitch }),
      });
      setActiveJob(res.job);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsReanalyzing(false);
    }
  };

  const handleOpenInEditor = async (clipId: string) => {
    try {
      const res = await apiFetch<{ projectId: string }>(`/clips/${clipId}/open-in-editor`, {
        method: 'POST',
      });
      navigate(`/editor/${res.projectId}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleMarkAsReview = async (clip: Clip) => {
    setError('');
    try {
      await apiFetch(`/clips/${clip._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'review' }),
      });
      setClips((prev) => prev.filter((c) => c._id !== clip._id));
      setNotice(`Moved "${clip.title}" to Review Queue.`);
      toast.success(`Moved "${clip.title}" to Review Queue.`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleConnectYouTube = async () => {
    setError('');
    try {
      const res = await apiFetch<{ url: string }>('/youtube/auth-url');
      window.location.href = res.url;
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePostToYouTube = async (clip: Clip) => {
    if (!project || postingClipId) return;
    setError('');
    setNotice('');
    setPostingClipId(clip._id);
    try {
      const res = await apiFetch<{ youtubeUrl: string; youtubeVideoId: string }>(
        '/schedule/publish-youtube-short',
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: project._id,
            clipId: clip._id,
            title: clip.title,
            description: `${clip.description || clip.hook || ''}\n\n#Shorts`,
            videoUrl: clip.exportedUrl || project.videoUrl,
            privacyStatus: ytPrivacy,
          }),
        }
      );
      setPostedYtUrls((prev) => ({ ...prev, [clip._id]: res.youtubeUrl }));
      const msg = `Posted "${clip.title}" to YouTube Shorts!`;
      setNotice(`${msg} ${res.youtubeUrl}`);
      toast.success(msg);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPostingClipId(null);
    }
  };

  const previewSegment = (start: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = start;
      void videoRef.current.play();
    }
  };

  return (
    <div className="themed-tool-page themed-tool-page--clips max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Scissors className="w-6 h-6 text-violet-400" />
            AI Logical Clip Generator
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Extracts complete, self-contained moments snapped to natural speech pauses—never random
            mid-sentence cuts.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          {project && (
            <button
              onClick={() => {
                setProject(null);
                setClips([]);
                setActiveJob(null);
                setError('');
                setNotice('');
                setSearchParams({});
              }}
              className="px-4 py-2.5 rounded-xl bg-[#181825] hover:bg-[#232336] border border-[#2b2b40] text-zinc-200 text-sm font-medium transition"
            >
              + Import Another Video
            </button>
          )}
          <button
            onClick={handleRunDemo}
            className="px-4 py-2.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 text-violet-200 text-sm font-medium flex items-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" />
            Load Instant Demo Video
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm">
          {notice}
        </div>
      )}

      {/* Configuration Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-[#12121b] border border-[#222234]">
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">AI Provider</label>
          <select
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value as AiProvider)}
            className="w-full px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          >
            <option value="gemini">Google Gemini (Recommended)</option>
            <option value="openai">OpenAI GPT</option>
            <option value="claude">Anthropic Claude</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">Target Clip Duration</label>
          <div className="grid grid-cols-4 gap-1.5">
            {[15, 30, 45, 60].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setTargetDuration(sec)}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  targetDuration === sec
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-[#0b0b11] border-[#26263a] text-zinc-400 hover:text-white'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">Transcript & Caption Language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
            className="w-full px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          >
            <option value="en">English (en)</option>
            <option value="hi">Hindi / हिन्दी (hi)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">AI Story Stitch (Unique)</label>
          <button
            type="button"
            onClick={() => setStoryStitch((s) => !s)}
            className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border transition flex items-center justify-between ${
              storyStitch
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-[#0b0b11] border-[#26263a] text-zinc-400'
            }`}
          >
            <span>Non-Linear Hook+Body+Payoff</span>
            <span>{storyStitch ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Upload / YouTube Import */}
      {!project && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <label className="p-8 rounded-2xl border-2 border-dashed border-[#2b2b42] hover:border-violet-500/60 bg-[#11111a] flex flex-col items-center justify-center text-center cursor-pointer transition">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 text-violet-300 flex items-center justify-center mb-3">
              <Upload className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-white">Upload Local Video</h3>
            <p className="text-xs text-zinc-400 mt-1">MP4, MOV, WebM up to 500MB</p>
            {uploadPct !== null && (
              <div className="w-full max-w-xs mt-4">
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-violet-500 transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
                <p className="text-xs text-violet-300 mt-1">{uploadPct}% uploaded</p>
              </div>
            )}
            <input type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={handleFileUpload} />
          </label>

          <form onSubmit={handleYoutubeImport} className="p-6 rounded-2xl bg-[#11111a] border border-[#222234] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm mb-3">
                <Youtube className="w-5 h-5" />
                Import via Authorized YouTube Link
              </div>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white mb-3"
              />
              <label className="flex items-start gap-2 text-xs text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ytAuthorized}
                  onChange={(e) => setYtAuthorized(e.target.checked)}
                  className="mt-0.5 rounded border-zinc-600"
                />
                I confirm I own or have permission to clip and repurpose this video under applicable platform rules.
              </label>
            </div>
            <button
              type="submit"
              className="mt-4 w-full py-2.5 rounded-xl bg-[#1c1c2a] hover:bg-[#252538] border border-[#2e2e45] text-sm font-medium text-white transition"
            >
              Import & Analyze Link
            </button>
          </form>
        </div>
      )}

      {/* Job Progress */}
      {activeJob && activeJob.status !== 'completed' && activeJob.status !== 'failed' && (
        <div className="p-5 rounded-2xl bg-[#131320] border border-violet-500/30 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium text-violet-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              {activeJob.stage}
            </span>
            <span className="font-mono text-xs text-violet-300">{activeJob.progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${activeJob.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Project Workspace */}
      {project && (
        <div className="space-y-6">
          {/* Top Row: Video Preview + Transcript side-by-side (equal height, no dead space) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 rounded-2xl bg-[#12121b] border border-[#222234] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="font-semibold text-sm text-white truncate">{project.title}</h3>
                <button
                  onClick={handleReanalyze}
                  disabled={isReanalyzing || isJobRunning}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-medium text-white flex items-center gap-1.5 shrink-0 transition"
                >
                  {isReanalyzing || isJobRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  {isReanalyzing || isJobRunning ? 'Re-analyzing...' : 'Re-analyze'}
                </button>
              </div>
              {project.videoUrl && (
                <video
                  ref={videoRef}
                  src={project.videoUrl}
                  controls
                  className="w-full rounded-xl bg-black aspect-video"
                />
              )}
              <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
                <span>Duration: {Math.round(project.duration)}s</span>
                <span>
                  {project.width}×{project.height}
                </span>
                <span>Pauses: {project.silenceBoundaries?.length || 0}</span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#12121b] border border-[#222234] p-4 flex flex-col max-h-[420px]">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3 shrink-0">
                Transcript ({project.transcript?.length || 0} segments)
              </h4>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {project.transcript?.map((seg) => (
                  <div
                    key={seg.id}
                    onClick={() => previewSegment(seg.start)}
                    className="p-2.5 rounded-xl bg-[#171724] hover:bg-[#1e1e2e] cursor-pointer transition"
                  >
                    <span className="text-[11px] font-mono text-cyan-400">
                      {seg.start.toFixed(1)}s – {seg.end.toFixed(1)}s
                    </span>
                    <p className="text-xs text-zinc-200 mt-0.5 leading-snug">{seg.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Full-Width Grid: Compact Logical Clip Suggestions */}
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-cyan-400" />
                Logical AI Clips ({clips.length})
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => navigate('/review')}
                  className="px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-medium text-amber-200 flex items-center gap-1.5 transition"
                >
                  <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
                  Review Queue
                </button>
                <select
                  value={ytPrivacy}
                  onChange={(e) => setYtPrivacy(e.target.value as 'public' | 'unlisted' | 'private')}
                  className="px-2.5 py-1 rounded-lg bg-[#12121b] border border-[#2a2a3e] text-xs text-zinc-200"
                  title="YouTube upload privacy"
                >
                  <option value="public">YouTube: Public</option>
                  <option value="unlisted">YouTube: Unlisted</option>
                  <option value="private">YouTube: Private</option>
                </select>
                {ytStatus.connected ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-1.5">
                    <Youtube className="w-3.5 h-3.5 text-red-400" />
                    {ytStatus.channelTitle || 'YouTube Connected'}
                  </span>
                ) : (
                  <button
                    onClick={handleConnectYouTube}
                    className="px-3 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-medium text-red-200 flex items-center gap-1.5 transition"
                  >
                    <Youtube className="w-3.5 h-3.5 text-red-400" />
                    Connect YouTube
                  </button>
                )}
              </div>
            </div>

            {clips.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#12121b] border border-[#222234] text-center text-sm text-zinc-400">
                Analyzing video for complete, self-contained moments...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {clips.map((clip, index) => (
                  <div
                    key={clip._id}
                    className="p-4 rounded-2xl bg-[#12121b] border border-[#242438] hover:border-violet-500/45 transition flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">
                            Clip #{index + 1}
                          </span>
                          {clip.isStitched && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              Story Stitch
                            </span>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                          {clip.engagementScore}/100
                        </span>
                      </div>

                      {project.videoUrl && (
                        <BoundedClipPlayer
                          src={project.videoUrl}
                          startTime={clip.startTime}
                          endTime={clip.endTime}
                          duration={clip.duration}
                          transcript={project.transcript}
                        />
                      )}

                      <div className="text-xs font-mono text-cyan-300 flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        {clip.startTime.toFixed(1)}s → {clip.endTime.toFixed(1)}s ({Math.round(clip.duration)}s)
                      </div>

                      <h4 className="text-sm font-semibold text-white line-clamp-1">
                        {clip.title}
                      </h4>
                    </div>

                    <div className="pt-2.5 border-t border-[#1e1e2e] flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-zinc-400 truncate capitalize">
                        {clip.suggestedPlatform.replace('_', ' ')}
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => handleMarkAsReview(clip)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-200 flex items-center gap-1 shrink-0 transition"
                          title="Move clip to Review Queue"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
                          Mark as Review
                        </button>

                        {postedYtUrls[clip._id] ? (
                          <a
                            href={postedYtUrls[clip._id]}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-1 shrink-0"
                          >
                            <Youtube className="w-3.5 h-3.5 text-red-400" />
                            Posted ✓
                          </a>
                        ) : (
                          <button
                            onClick={() => handlePostToYouTube(clip)}
                            disabled={postingClipId === clip._id}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1 shrink-0 transition"
                          >
                            {postingClipId === clip._id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Youtube className="w-3.5 h-3.5" />
                            )}
                            {postingClipId === clip._id ? 'Posting...' : 'Post to YouTube'}
                          </button>
                        )}

                        <button
                          onClick={() => handleOpenInEditor(clip._id)}
                          className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                        >
                          Open in Editor
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
