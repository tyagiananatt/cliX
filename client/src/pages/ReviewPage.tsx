import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  Clock,
  Youtube,
  ArrowRight,
  Loader2,
  Trash2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { toast } from '../store/toastStore';
import { BoundedClipPlayer } from '../components/clips/BoundedClipPlayer';
import type { Clip, TranscriptSegment } from '../types';

type ReviewClipItem = Clip & {
  videoUrl: string;
  projectTitle: string;
  transcript: TranscriptSegment[];
};

export const ReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [clips, setClips] = useState<ReviewClipItem[]>([]);
  const [loading, setLoading] = useState(true);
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

  const loadReviewClips = async () => {
    setLoading(true);
    try {
      const [clipsRes, ytRes] = await Promise.all([
        apiFetch<{ clips: ReviewClipItem[] }>('/clips/review'),
        apiFetch<{ configured: boolean; connected: boolean; channelTitle: string | null }>(
          '/youtube/status'
        ).catch(() => ({ configured: false, connected: false, channelTitle: null })),
      ]);
      setClips(clipsRes.clips);
      setYtStatus(ytRes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReviewClips();
  }, []);

  const handleConnectYouTube = async () => {
    setError('');
    try {
      const res = await apiFetch<{ url: string }>('/youtube/auth-url');
      window.location.href = res.url;
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePostToYouTube = async (clip: ReviewClipItem) => {
    if (postingClipId) return;
    setError('');
    setNotice('');
    setPostingClipId(clip._id);
    try {
      const res = await apiFetch<{ youtubeUrl: string }>('/schedule/publish-youtube-short', {
        method: 'POST',
        body: JSON.stringify({
          projectId: clip.projectId,
          clipId: clip._id,
          title: clip.title,
          description: `${clip.description || clip.hook || ''}\n\n#Shorts`,
          videoUrl: clip.videoUrl,
          privacyStatus: ytPrivacy,
        }),
      });
      setPostedYtUrls((prev) => ({ ...prev, [clip._id]: res.youtubeUrl }));
      setNotice(`Posted "${clip.title}" to YouTube Shorts: ${res.youtubeUrl}`);
      toast.success(`Posted "${clip.title}" to YouTube Shorts!`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPostingClipId(null);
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

  const handleRemoveFromReview = async (clipId: string) => {
    setError('');
    try {
      await apiFetch(`/clips/${clipId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'suggested' }),
      });
      setClips((prev) => prev.filter((c) => c._id !== clipId));
      setNotice('Removed clip from Review Queue.');
      toast.info('Removed clip from Review Queue.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="themed-tool-page max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BookmarkCheck className="w-6 h-6 text-amber-400" />
            Review Queue ({clips.length})
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Clips you marked for review. Preview, edit, or post them directly to YouTube Shorts.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={ytPrivacy}
            onChange={(e) => setYtPrivacy(e.target.value as 'public' | 'unlisted' | 'private')}
            className="px-3 py-2 rounded-xl bg-[#12121b] border border-[#2a2a3e] text-xs text-zinc-200"
          >
            <option value="public">YouTube: Public</option>
            <option value="unlisted">YouTube: Unlisted</option>
            <option value="private">YouTube: Private</option>
          </select>

          {ytStatus.connected ? (
            <span className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-1.5">
              <Youtube className="w-4 h-4 text-red-400" />
              {ytStatus.channelTitle || 'YouTube Connected'}
            </span>
          ) : (
            <button
              onClick={handleConnectYouTube}
              className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-medium text-red-200 flex items-center gap-1.5 transition"
            >
              <Youtube className="w-4 h-4 text-red-400" />
              Connect YouTube
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 break-all">
          <Sparkles className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {loading ? (
        <div className="p-12 rounded-2xl bg-[#12121b] border border-[#222234] flex items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading review queue...
        </div>
      ) : clips.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#12121b] border border-[#222234] text-center space-y-3">
          <BookmarkCheck className="w-10 h-10 text-zinc-600 mx-auto" />
          <div className="text-sm font-medium text-zinc-300">No clips in your Review Queue yet</div>
          <p className="text-xs text-zinc-500">
            Generate clips in the AI Clip Generator and click <strong>Mark as Review</strong> to save them here.
          </p>
          <button
            onClick={() => navigate('/clip-generator')}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
          >
            Go to AI Clip Generator
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clips.map((clip) => (
            <div
              key={clip._id}
              className="p-4 rounded-2xl bg-[#12121b] border border-amber-500/30 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 truncate">
                    {clip.projectTitle}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shrink-0">
                    {clip.engagementScore}/100
                  </span>
                </div>

                {clip.videoUrl && (
                  <BoundedClipPlayer
                    src={clip.videoUrl}
                    startTime={clip.startTime}
                    endTime={clip.endTime}
                    duration={clip.duration}
                    transcript={clip.transcript}
                  />
                )}

                <div className="text-xs font-mono text-cyan-300 flex items-center gap-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  {clip.startTime.toFixed(1)}s → {clip.endTime.toFixed(1)}s ({Math.round(clip.duration)}s)
                </div>

                <h4 className="text-sm font-semibold text-white line-clamp-1">{clip.title}</h4>
                {clip.hook && <p className="text-xs text-zinc-400 line-clamp-2">{clip.hook}</p>}
              </div>

              <div className="pt-2.5 border-t border-[#1e1e2e] flex items-center justify-between gap-2 flex-wrap">
                <button
                  onClick={() => handleRemoveFromReview(clip._id)}
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-rose-300 transition"
                  title="Remove from Review"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-2">
                  {postedYtUrls[clip._id] ? (
                    <a
                      href={postedYtUrls[clip._id]}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-1"
                    >
                      <Youtube className="w-3.5 h-3.5 text-red-400" />
                      Posted ✓
                    </a>
                  ) : (
                    <button
                      onClick={() => handlePostToYouTube(clip)}
                      disabled={postingClipId === clip._id}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-1 transition"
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
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1"
                  >
                    Edit
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
