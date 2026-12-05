import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarClock,
  Download,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Link2,
  Instagram,
  Youtube,
  Send,
  Loader2,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { toast } from '../store/toastStore';
import { useAuthStore } from '../store/authStore';
import { BoundedClipPlayer } from '../components/clips/BoundedClipPlayer';
import type { Clip, PlatformTarget, Project, ScheduledPost, TranscriptSegment } from '../types';

type ReelClipItem = Clip & {
  videoUrl: string;
  projectTitle: string;
  transcript?: TranscriptSegment[];
};

export const SchedulePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedProjectId = searchParams.get('project') || '';
  const { user, fetchMe } = useAuthStore();

  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [reelClips, setReelClips] = useState<ReelClipItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(preselectedProjectId);
  const [platform, setPlatform] = useState<PlatformTarget>('youtube_shorts');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledFor, setScheduledFor] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [error, setError] = useState('');
  const [igHandle, setIgHandle] = useState('@creator_reels');
  const [igCaption, setIgCaption] = useState('New short clip edited with ClipForge AI #Reels #Shorts');
  const [igUserId, setIgUserId] = useState('');
  const [igAccessToken, setIgAccessToken] = useState('');
  const [showReelClips, setShowReelClips] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [igNotice, setIgNotice] = useState('');
  const [ytStatus, setYtStatus] = useState<{
    configured: boolean;
    connected: boolean;
    channelTitle: string | null;
    redirectUri?: string;
  }>({ configured: false, connected: false, channelTitle: null });
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');
  const [ytNotice, setYtNotice] = useState('');
  const [publishingYtId, setPublishingYtId] = useState<string | null>(null);

  const loadData = async () => {
    const [schedRes, projRes, ytRes] = await Promise.all([
      apiFetch<{ posts: ScheduledPost[]; reelClips?: ReelClipItem[] }>('/schedule'),
      apiFetch<{ projects: Project[] }>('/projects'),
      apiFetch<{ configured: boolean; connected: boolean; channelTitle: string | null; redirectUri?: string }>(
        '/youtube/status'
      ).catch(() => ({ configured: false, connected: false, channelTitle: null })),
    ]);
    setPosts(schedRes.posts);
    setReelClips(schedRes.reelClips || []);
    setProjects(projRes.projects.filter((p) => p.exportedUrl || p.videoUrl));
    setYtStatus(ytRes);
  };

  useEffect(() => {
    void loadData();
    const ytParam = searchParams.get('youtube');
    if (ytParam === 'connected') {
      setYtNotice('YouTube channel connected! You can now post Shorts in 1 click.');
      toast.success('YouTube channel connected!');
      void fetchMe();
    } else if (ytParam === 'error') {
      const msg = searchParams.get('msg') || 'YouTube OAuth connection failed.';
      setError(msg);
      toast.error(msg);
    }
  }, []);

  useEffect(() => {
    const found = projects.find((p) => p._id === selectedProjectId);
    if (found && !title) {
      setTitle(found.title);
    }
  }, [selectedProjectId, projects, title]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const proj = projects.find((p) => p._id === selectedProjectId) || projects[0];
    if (!proj) {
      setError('Please export or create a video project first.');
      return;
    }

    try {
      await apiFetch('/schedule', {
        method: 'POST',
        body: JSON.stringify({
          projectId: proj._id,
          title: title || proj.title,
          description,
          hashtags: ['#Shorts', '#Reels'],
          platform,
          scheduledFor,
          videoUrl: proj.exportedUrl || proj.videoUrl,
        }),
      });
      setTitle('');
      setDescription('');
      toast.success('Post scheduled!');
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleConnectDemo = async (plat: PlatformTarget) => {
    await apiFetch('/schedule/connect-demo-account', {
      method: 'POST',
      body: JSON.stringify({ platform: plat, handle: `@creator_${plat.split('_')[0]}` }),
    });
    await fetchMe();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/schedule/${id}`, { method: 'DELETE' });
    toast.info('Scheduled post deleted.');
    await loadData();
  };

  const handleLoadInstagramClips = (e: React.FormEvent) => {
    e.preventDefault();
    setShowReelClips(true);
    setIgNotice('');
    setError('');
  };

  const handleOneClickPublishClip = async (clip: ReelClipItem) => {
    setPublishingId(clip._id);
    setError('');
    setIgNotice('');
    try {
      const res = await apiFetch<{ post: ScheduledPost; demoMode: boolean; notice?: string }>(
        '/schedule/publish-instagram-reel',
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: clip.projectId,
            clipId: clip._id,
            title: clip.title,
            caption: `${clip.title}\n\n${igCaption}`,
            videoUrl: clip.videoUrl,
            igUserId: igUserId || undefined,
            igAccessToken: igAccessToken || undefined,
          }),
        }
      );
      setIgNotice(
        res.notice ||
          `Published "${clip.title}" to Instagram Reels (${res.post.status}).`
      );
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPublishingId(null);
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

  const handleDisconnectYouTube = async () => {
    setError('');
    try {
      await apiFetch('/youtube/disconnect', { method: 'POST' });
      setYtNotice('YouTube channel disconnected.');
      await loadData();
      await fetchMe();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleOneClickPublishYouTube = async (clip: ReelClipItem) => {
    setPublishingYtId(clip._id);
    setError('');
    setYtNotice('');
    try {
      const res = await apiFetch<{ youtubeUrl: string; youtubeVideoId: string }>(
        '/schedule/publish-youtube-short',
        {
          method: 'POST',
          body: JSON.stringify({
            projectId: clip.projectId,
            clipId: clip._id,
            title: clip.title,
            description: `${clip.description || clip.hook || ''}\n\n#Shorts`,
            videoUrl: clip.videoUrl,
            privacyStatus: ytPrivacy,
          }),
        }
      );
      setYtNotice(`Uploaded "${clip.title}" to YouTube Shorts: ${res.youtubeUrl}`);
      toast.success(`Uploaded "${clip.title}" to YouTube Shorts!`);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPublishingYtId(null);
    }
  };

  return (
    <div className="themed-tool-page themed-tool-page--schedule max-w-7xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <CalendarClock className="w-6 h-6 text-rose-400" />
          Smart Scheduling & Publishing
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Plan your short-form release calendar or download exported MP4s for manual upload.
        </p>
      </div>

      {/* Clear Demo Mode Notice */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-sm text-amber-200">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong className="font-semibold">Demo Scheduling Mode Active:</strong> Official YouTube,
          Instagram, TikTok, and Facebook OAuth API credentials are not configured in this local
          environment. Posts scheduled here are saved as <code>demo_scheduled</code>—they are NOT
          published externally unless you provide valid Instagram Graph API credentials + a public
          HTTPS URL. Use the Download button on any item for manual publishing.
        </div>
      </div>

      {/* YouTube Shorts 1-Click Auto-Publish */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1f1215] to-[#12121b] border border-red-500/30 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Youtube className="w-5 h-5 text-red-400" />
              YouTube Shorts 1-Click Auto-Publish
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Connect your YouTube channel once, then auto-render (9:16 + captions) and upload any clip directly.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={ytPrivacy}
              onChange={(e) => setYtPrivacy(e.target.value as 'public' | 'unlisted' | 'private')}
              className="px-3 py-1.5 rounded-xl bg-[#0b0b11] border border-[#2a2a3e] text-xs text-white"
            >
              <option value="public">Privacy: Public</option>
              <option value="unlisted">Privacy: Unlisted</option>
              <option value="private">Privacy: Private</option>
            </select>
            {ytStatus.connected ? (
              <>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-medium">
                  Connected: {ytStatus.channelTitle || 'YouTube'}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectYouTube}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200"
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnectYouTube}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Youtube className="w-4 h-4" />
                Connect YouTube Channel
              </button>
            )}
          </div>
        </div>

        {!ytStatus.configured && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            Add <code>YOUTUBE_CLIENT_ID</code> and <code>YOUTUBE_CLIENT_SECRET</code> to <code>.env</code> (Redirect URI:{' '}
            <code>{ytStatus.redirectUri || 'http://localhost:5000/api/youtube/callback'}</code>), then restart the server.
          </div>
        )}

        {ytNotice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 break-all">
            {ytNotice}
          </div>
        )}

        {reelClips.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {reelClips.slice(0, 6).map((clip) => (
              <div
                key={`yt-${clip._id}`}
                className="p-3 rounded-xl bg-[#12121c] border border-[#242438] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{clip.title}</div>
                  <div className="text-[11px] text-zinc-400">
                    {Math.round(clip.duration)}s • {clip.projectTitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOneClickPublishYouTube(clip)}
                  disabled={publishingYtId === clip._id || !ytStatus.connected}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1 shrink-0"
                >
                  {publishingYtId === clip._id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  {publishingYtId === clip._id ? 'Uploading...' : 'Post'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Instagram Reel 1-Click Automation */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-[#191224] to-[#12121b] border border-pink-500/30 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Instagram className="w-5 h-5 text-pink-400" />
              Instagram Reel 1-Click Publish
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Enter your Instagram Reel details, submit to load ready clips, and upload in one click.
            </p>
          </div>
        </div>

        <form onSubmit={handleLoadInstagramClips} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] text-zinc-400">Instagram Account / Handle</label>
            <input
              type="text"
              required
              value={igHandle}
              onChange={(e) => setIgHandle(e.target.value)}
              placeholder="@your_insta_handle"
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#2a2a3e] text-xs text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-[11px] text-zinc-400">Reel Caption & Hashtags</label>
            <input
              type="text"
              value={igCaption}
              onChange={(e) => setIgCaption(e.target.value)}
              placeholder="Write default Reel caption..."
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#2a2a3e] text-xs text-white"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-pink-600 to-violet-600 hover:from-pink-500 hover:to-violet-500 text-xs font-semibold text-white transition"
            >
              Show Ready Clips
            </button>
          </div>

          <details className="md:col-span-4 text-xs text-zinc-400">
            <summary className="cursor-pointer hover:text-zinc-200">
              Optional: Connect Live Instagram Graph API Credentials (for real publishing)
            </summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
              <input
                type="text"
                value={igUserId}
                onChange={(e) => setIgUserId(e.target.value)}
                placeholder="Instagram Business User ID (IG_USER_ID)"
                className="px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#2a2a3e] text-xs text-white"
              />
              <input
                type="password"
                value={igAccessToken}
                onChange={(e) => setIgAccessToken(e.target.value)}
                placeholder="Meta Graph API Access Token (IG_ACCESS_TOKEN)"
                className="px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#2a2a3e] text-xs text-white"
              />
            </div>
          </details>
        </form>

        {igNotice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
            {igNotice}
          </div>
        )}

        {showReelClips && (
          <div className="pt-2 border-t border-[#242438]">
            {reelClips.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4">
                No Logical AI Clips found yet. Generate clips in the AI Clip Generator first.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reelClips.map((clip, idx) => (
                  <div
                    key={clip._id}
                    className="p-3.5 rounded-xl bg-[#11111a] border border-[#26263a] space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-semibold">
                          Clip #{idx + 1}
                        </span>
                        <span className="font-mono text-cyan-300">
                          {clip.startTime.toFixed(1)}s → {clip.endTime.toFixed(1)}s ({Math.round(clip.duration)}s)
                        </span>
                      </div>
                      <BoundedClipPlayer
                        src={clip.videoUrl}
                        startTime={clip.exportedUrl ? 0 : clip.startTime}
                        endTime={clip.exportedUrl ? clip.duration : clip.endTime}
                        duration={clip.duration}
                        transcript={clip.transcript}
                      />
                      <h4 className="text-xs font-semibold text-white truncate">{clip.title}</h4>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {clip.projectTitle} • {igHandle}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={publishingId === clip._id}
                      onClick={() => handleOneClickPublishClip(clip)}
                      className="w-full py-2 px-3 rounded-lg bg-pink-600 hover:bg-pink-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      {publishingId === clip._id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Rendering & Uploading Reel...
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          1-Click Upload to Insta
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Schedule Form & Accounts */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSchedule}
            className="p-5 rounded-2xl bg-[#12121b] border border-[#222234] space-y-4"
          >
            <h2 className="font-semibold text-sm text-white">Schedule New Post</h2>
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-300 text-xs">{error}</div>
            )}

            <div>
              <label className="text-xs text-zinc-400">Select Video Project</label>
              <select
                value={selectedProjectId || projects[0]?._id || ''}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
              >
                {projects.length === 0 && <option value="">No exported videos yet</option>}
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({p.exportedUrl ? 'Exported' : 'Draft'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-400">Target Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformTarget)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
              >
                <option value="youtube_shorts">YouTube Shorts</option>
                <option value="instagram_reels">Instagram Reels</option>
                <option value="tiktok">TikTok</option>
                <option value="facebook_reels">Facebook Reels</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-zinc-400">Post Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Catchy short title..."
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400">Publish Date & Time</label>
              <input
                type="datetime-local"
                required
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white"
            >
              Add to Publishing Calendar (Demo)
            </button>
          </form>

          {/* Connected Accounts */}
          <div className="p-5 rounded-2xl bg-[#12121b] border border-[#222234] space-y-3">
            <h3 className="font-semibold text-sm text-white">Connected Channels (Demo OAuth)</h3>
            {(['youtube_shorts', 'instagram_reels', 'tiktok', 'facebook_reels'] as const).map(
              (plat) => {
                const connected = user?.connectedAccounts?.find((a) => a.platform === plat);
                return (
                  <div
                    key={plat}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#171724] text-xs"
                  >
                    <div>
                      <span className="font-medium text-white capitalize">
                        {plat.replace('_', ' ')}
                      </span>
                      {connected && (
                        <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> {connected.handle} (Demo)
                        </p>
                      )}
                    </div>
                    {!connected && (
                      <button
                        onClick={() => handleConnectDemo(plat)}
                        className="px-2.5 py-1 rounded-lg bg-[#222234] hover:bg-violet-600 text-zinc-200 flex items-center gap-1"
                      >
                        <Link2 className="w-3 h-3" /> Connect
                      </button>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>

        {/* Right: Calendar List */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-semibold text-base text-white">
            Publishing Calendar ({posts.length})
          </h2>

          {posts.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#12121b] border border-[#222234] text-center text-sm text-zinc-500">
              No scheduled posts yet.
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div
                  key={post._id}
                  className="p-4 rounded-2xl bg-[#12121b] border border-[#242438] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-medium capitalize">
                        {post.platform.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono">
                        {post.status}
                      </span>
                    </div>
                    <h4 className="font-semibold text-sm text-white">{post.title}</h4>
                    <p className="text-xs text-zinc-400">
                      Scheduled for: {new Date(post.scheduledFor).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={post.videoUrl}
                      download
                      className="px-3 py-1.5 rounded-lg bg-[#1b1b29] hover:bg-[#242436] text-xs text-zinc-200 flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                    <button
                      onClick={() => handleDelete(post._id)}
                      className="p-2 rounded-lg bg-[#1b1b29] text-zinc-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
