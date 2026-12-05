import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Wand2,
  Upload,
  Volume2,
  Film,
  Loader2,
  ArrowRight,
  Trash2,
  Plus,
} from 'lucide-react';
import { apiFetch, uploadFileWithProgress } from '../services/api';
import { toast } from '../store/toastStore';
import type { AiProvider, Job, Project, StoryboardScene } from '../types';

export const CreateVideoPage: React.FC = () => {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState(
    'Create a 30-second motivational video about consistency, with cinematic visuals, bold captions, and energetic background music.'
  );
  const [durationSec, setDurationSec] = useState(24);
  const [provider, setProvider] = useState<AiProvider>('gemini');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');

  const [script, setScript] = useState('');
  const [scenes, setScenes] = useState<StoryboardScene[]>([]);
  const [generatingStoryboard, setGeneratingStoryboard] = useState(false);
  const [renderingJob, setRenderingJob] = useState<Job | null>(null);
  const [renderedProject, setRenderedProject] = useState<Project | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!renderingJob || renderingJob.status === 'completed' || renderingJob.status === 'failed') return;
    const timer = setInterval(async () => {
      const res = await apiFetch<{ job: Job }>(`/jobs/${renderingJob._id}`);
      setRenderingJob(res.job);
      if (res.job.status === 'completed') {
        clearInterval(timer);
        const projRes = await apiFetch<{ project: Project }>(`/projects/${res.job.projectId}`);
        setRenderedProject(projRes.project);
      } else if (res.job.status === 'failed') {
        clearInterval(timer);
        setError(res.job.error || 'Video render failed');
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [renderingJob]);

  const handleGenerateStoryboard = async () => {
    setError('');
    setGeneratingStoryboard(true);
    try {
      const res = await apiFetch<{ script: string; scenes: StoryboardScene[] }>('/ai/storyboard', {
        method: 'POST',
        body: JSON.stringify({ prompt, durationSec, provider, language }),
      });
      setScript(res.script);
      setScenes(res.scenes);
      toast.success(`Generated ${res.scenes.length}-scene storyboard!`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGeneratingStoryboard(false);
    }
  };

  const handleSceneAssetUpload = async (sceneId: string, file: File) => {
    try {
      const res = await uploadFileWithProgress<{ url: string; path: string; mimetype: string }>(
        '/ai/upload-asset',
        file,
        'file',
        () => {}
      );
      setScenes((prev) =>
        prev.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                mediaUrl: res.url,
                mediaPath: res.path,
                mediaType: res.mimetype.startsWith('video') ? 'video' : 'image',
              }
            : s
        )
      );
      toast.success('Scene media uploaded!');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const speakPreview = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language === 'hi' ? 'hi-IN' : 'en-US';
      window.speechSynthesis.speak(utter);
    }
  };

  const handleRenderVideo = async () => {
    if (scenes.length === 0) return;
    setError('');
    try {
      const res = await apiFetch<{ project: Project; job: Job }>('/ai/generate-video', {
        method: 'POST',
        body: JSON.stringify({
          title: prompt.slice(0, 48),
          prompt,
          script,
          scenes,
          provider,
          language,
        }),
      });
      setRenderedProject(res.project);
      setRenderingJob(res.job);
      toast.info('Rendering short video...');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="themed-tool-page themed-tool-page--create max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-cyan-400" />
          Generate Short Video with AI
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Create a script and scene-by-scene storyboard from a prompt, attach images or clips, and
          render a real 9:16 MP4 using FFmpeg.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Prompt Input Card */}
      <div className="p-6 rounded-2xl bg-[#12121b] border border-[#222234] space-y-4">
        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Video Idea / Prompt
        </label>
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white focus:outline-none focus:border-cyan-500"
          placeholder="Describe your short video..."
        />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as AiProvider)}
            className="px-3 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI GPT</option>
            <option value="claude">Anthropic Claude</option>
          </select>

          <select
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            className="px-3 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          >
            <option value={15}>15 seconds</option>
            <option value={24}>24–30 seconds</option>
            <option value={45}>45 seconds</option>
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
            className="px-3 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
          </select>

          <button
            onClick={handleGenerateStoryboard}
            disabled={generatingStoryboard}
            className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {generatingStoryboard ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            Generate Storyboard
          </button>
        </div>
      </div>

      {/* Storyboard Editor */}
      {scenes.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Scene-by-Scene Storyboard</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setScenes([
                    ...scenes,
                    {
                      id: `scene-${Date.now()}`,
                      order: scenes.length + 1,
                      duration: 5,
                      narration: 'New scene narration...',
                      visualPrompt: 'Dark studio background',
                      captionText: 'NEW SCENE CAPTION',
                      mediaType: 'color',
                      bgColor: '#1a1630',
                    },
                  ])
                }
                className="px-3 py-2 rounded-xl bg-[#181824] border border-[#2b2b40] text-xs font-medium text-zinc-200 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Scene
              </button>
              <button
                onClick={handleRenderVideo}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-2"
              >
                <Film className="w-4 h-4" />
                Assemble & Render MP4
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scenes.map((scene, idx) => (
              <div
                key={scene.id}
                className="p-4 rounded-2xl bg-[#12121b] border border-[#222234] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-300">
                    Scene {idx + 1} • {scene.duration}s
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => speakPreview(scene.narration)}
                      title="Preview Voiceover (Browser TTS)"
                      className="p-1.5 rounded-lg bg-[#1b1b29] text-zinc-300 hover:text-cyan-300"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setScenes(scenes.filter((s) => s.id !== scene.id))}
                      className="p-1.5 rounded-lg bg-[#1b1b29] text-zinc-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-500">On-Screen Caption</label>
                  <input
                    type="text"
                    value={scene.captionText}
                    onChange={(e) =>
                      setScenes(
                        scenes.map((s) => (s.id === scene.id ? { ...s, captionText: e.target.value } : s))
                      )
                    }
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-[#0b0b11] border border-[#26263a] text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-500">Voiceover / Narration</label>
                  <textarea
                    rows={2}
                    value={scene.narration}
                    onChange={(e) =>
                      setScenes(
                        scenes.map((s) => (s.id === scene.id ? { ...s, narration: e.target.value } : s))
                      )
                    }
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-[#0b0b11] border border-[#26263a] text-xs text-zinc-200"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1e1e2e]">
                  <span className="text-[11px] text-zinc-400 truncate max-w-[180px]">
                    {scene.mediaUrl ? 'Custom media attached' : 'FFmpeg kinetic card'}
                  </span>
                  <label className="px-3 py-1.5 rounded-lg bg-[#1b1b29] hover:bg-[#242436] text-xs text-zinc-200 cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-3 h-3" />
                    Attach Image/Clip
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleSceneAssetUpload(scene.id, f);
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Render Progress & Output */}
      {renderingJob && renderingJob.status !== 'completed' && renderingJob.status !== 'failed' && (
        <div className="p-5 rounded-2xl bg-[#131320] border border-cyan-500/30 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-cyan-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              {renderingJob.stage}
            </span>
            <span className="font-mono text-xs">{renderingJob.progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${renderingJob.progress}%` }} />
          </div>
        </div>
      )}

      {renderedProject?.exportedUrl && renderingJob?.status === 'completed' && (
        <div className="p-6 rounded-2xl bg-[#12121b] border border-emerald-500/30 flex flex-col md:flex-row items-center gap-6">
          <video
            src={renderedProject.exportedUrl}
            controls
            className="w-48 rounded-xl bg-black aspect-[9/16]"
          />
          <div className="space-y-3">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300">
              Rendered Successfully with FFmpeg
            </span>
            <h3 className="text-lg font-bold text-white">{renderedProject.title}</h3>
            <p className="text-sm text-zinc-400">
              Your vertical 9:16 short video is ready. Open it in the Timeline Editor to refine
              captions, add music, or export in 1080p.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate(`/editor/${renderedProject._id}`)}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white flex items-center gap-2"
              >
                Open in Video Editor
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={renderedProject.exportedUrl}
                download
                className="px-4 py-2 rounded-xl bg-[#1c1c2a] border border-[#2c2c40] text-sm font-medium text-white"
              >
                Download MP4
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
