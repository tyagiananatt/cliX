import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Clock3,
  FileVideo2,
  FolderKanban,
  Plus,
  Scissors,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import type { DashboardStats, Project } from '../types';
import { useAuthStore } from '../store/authStore';

const EMPTY_STATS: DashboardStats = {
  totalProjects: 0,
  uploadedVideos: 0,
  generatedClips: 0,
  draftVideos: 0,
  exportedVideos: 0,
  scheduledPosts: 0,
};

function formatProjectTitle(raw: string): string {
  return raw
    .replace(/^YTSave\.to_YouTube_Media_[A-Za-z0-9_-]+_/, '')
    .replace(/_/g, ' ')
    .trim() || raw;
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ projects: Project[]; stats: DashboardStats }>('/projects')
      .then((res) => {
        setProjects(res.projects);
        setStats(res.stats);
      })
      .catch(() => {
        setProjects([]);
        setStats(EMPTY_STATS);
      })
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    { label: 'Projects', value: stats.totalProjects, icon: FolderKanban },
    { label: 'Uploaded', value: stats.uploadedVideos, icon: Upload },
    { label: 'Clips Made', value: stats.generatedClips, icon: Scissors },
    { label: 'Drafts', value: stats.draftVideos, icon: FileVideo2 },
    { label: 'Exported', value: stats.exportedVideos, icon: CheckCircle2 },
    { label: 'Scheduled', value: stats.scheduledPosts, icon: CalendarClock },
  ];

  const openProject = (project: Project) => {
    if (project.type === 'long_to_short' && project.status === 'ready') {
      navigate(`/clip-generator?project=${project._id}`);
      return;
    }
    navigate(`/editor/${project._id}`);
  };

  const firstName = user?.name?.split(' ')[0] || 'Creator';
  const featuredProject = projects[0];
  const recentProjects = projects.slice(0, 6);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-black">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF4126] mb-1">
            CliX Studio Overview
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-black">
            Welcome back, {firstName}.
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Turn long-form videos into viral Shorts, edit captions, and post directly to YouTube.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap shrink-0">
          <button
            onClick={() => navigate('/clip-generator')}
            className="px-4 py-2.5 bg-[#FF4126] hover:bg-black text-white font-bold text-sm border-2 border-black flex items-center gap-2 transition"
          >
            <Plus className="w-4 h-4" />
            Clip Long Video
          </button>
          <button
            onClick={() => navigate('/create-video')}
            className="px-4 py-2.5 bg-black hover:bg-[#FF4126] text-white font-bold text-sm border-2 border-black flex items-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4" />
            Create from Prompt
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      <section aria-label="Studio stats" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="p-4 bg-white border-2 border-black flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-neutral-600">
              <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
              <Icon className="w-4 h-4 text-[#FF4126]" />
            </div>
            <div className="text-3xl font-black text-black">{loading ? '—' : value}</div>
          </div>
        ))}
      </section>

      {/* Featured Project + Quick Workflows */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Continue Recent Project */}
        <div className="lg:col-span-7 bg-white border-2 border-black flex flex-col justify-between">
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center flex-1">
            <div
              className="w-full sm:w-52 aspect-video bg-black border-2 border-black shrink-0 flex items-center justify-center relative overflow-hidden"
              style={
                featuredProject?.thumbnailUrl
                  ? {
                      backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.55)), url("${featuredProject.thumbnailUrl}")`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : undefined
              }
            >
              <Clapperboard className="w-8 h-8 text-white" />
              <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#FF4126] text-white text-[10px] font-bold uppercase">
                {featuredProject ? 'Latest' : 'New'}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF4126]">
                  {featuredProject ? 'Pick up where you left off' : 'Get Started'}
                </span>
                {featuredProject && (
                  <span className="px-2 py-0.5 bg-black text-white text-[10px] font-bold uppercase">
                    {featuredProject.status.replace(/_/g, ' ')}
                  </span>
                )}
              </div>

              <h2 className="text-xl font-black text-black line-clamp-2 break-words">
                {featuredProject
                  ? formatProjectTitle(featuredProject.title)
                  : loading
                    ? 'Loading your latest project...'
                    : 'Start your first viral Short'}
              </h2>

              <p className="text-xs font-medium text-neutral-600">
                {featuredProject
                  ? `${featuredProject.type === 'ai_generated' ? 'AI Generated' : 'Long-to-Shorts'} • ${
                      featuredProject.duration ? `${Math.round(featuredProject.duration)}s` : 'Draft'
                    } • ${featuredProject.language.toUpperCase()}`
                  : 'Import any YouTube link or upload a video to generate logical, high-retention clips.'}
              </p>

              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <button
                  disabled={loading}
                  onClick={() =>
                    featuredProject ? openProject(featuredProject) : navigate('/clip-generator')
                  }
                  className="px-4 py-2 bg-black hover:bg-[#FF4126] text-white text-xs font-bold border-2 border-black flex items-center gap-2 transition"
                >
                  {featuredProject ? 'Continue Project' : 'Open Clip Generator'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {featuredProject && (
                  <button
                    onClick={() => navigate(`/editor/${featuredProject._id}`)}
                    className="px-3.5 py-2 bg-white hover:bg-black hover:text-white text-black text-xs font-bold border-2 border-black transition"
                  >
                    Open Editor
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Studio Actions */}
        <div className="lg:col-span-5 grid grid-cols-1 gap-3">
          <button
            onClick={() => navigate('/clip-generator')}
            className="p-4 bg-white hover:bg-[#fffaf9] border-2 border-black hover:border-[#FF4126] text-left flex items-center justify-between gap-4 transition group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 bg-black text-white flex items-center justify-center shrink-0 group-hover:bg-[#FF4126] transition">
                <Scissors className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-black">AI Clip Generator</div>
                <div className="text-xs text-neutral-600 truncate">
                  YouTube or upload → viral Shorts with live captions
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-black shrink-0" />
          </button>

          <button
            onClick={() => navigate('/review')}
            className="p-4 bg-white hover:bg-[#fffaf9] border-2 border-black hover:border-[#FF4126] text-left flex items-center justify-between gap-4 transition group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 bg-black text-white flex items-center justify-center shrink-0 group-hover:bg-[#FF4126] transition">
                <BookmarkCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-black">Review Queue</div>
                <div className="text-xs text-neutral-600 truncate">
                  Preview marked clips & 1-click post to YouTube
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-black shrink-0" />
          </button>

          <button
            onClick={() => navigate('/create-video')}
            className="p-4 bg-white hover:bg-[#fffaf9] border-2 border-black hover:border-[#FF4126] text-left flex items-center justify-between gap-4 transition group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 bg-black text-white flex items-center justify-center shrink-0 group-hover:bg-[#FF4126] transition">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black text-black">Create Video from Idea</div>
                <div className="text-xs text-neutral-600 truncate">
                  Prompt → AI script, storyboard & 9:16 MP4 render
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-black shrink-0" />
          </button>
        </div>
      </section>

      {/* Recent Projects List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b-2 border-black pb-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FF4126]">
              Library
            </p>
            <h2 className="text-2xl font-black text-black">Recent Projects</h2>
          </div>
          <button
            onClick={() => navigate('/projects')}
            className="px-3.5 py-1.5 bg-white hover:bg-black hover:text-white text-black text-xs font-bold border-2 border-black flex items-center gap-1.5 transition"
          >
            View All Projects
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="p-8 border-2 border-black text-center text-sm font-medium text-neutral-600">
            Loading projects...
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="p-10 border-2 border-black text-center space-y-3 bg-[#f9f9f9]">
            <p className="text-sm font-bold text-black">No projects yet</p>
            <p className="text-xs text-neutral-600">
              Import a YouTube video or upload a file to create your first project.
            </p>
            <button
              onClick={() => navigate('/clip-generator')}
              className="px-4 py-2 bg-[#FF4126] hover:bg-black text-white text-xs font-bold border-2 border-black inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Project
            </button>
          </div>
        ) : (
          <div className="border-2 border-black divide-y-2 divide-black bg-white">
            {recentProjects.map((proj) => (
              <div
                key={proj._id}
                onClick={() => openProject(proj)}
                className="p-4 flex items-center justify-between gap-4 hover:bg-[#fffaf9] cursor-pointer transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-black truncate">
                    {formatProjectTitle(proj.title)}
                  </div>
                  <div className="text-xs text-neutral-600 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>{proj.type === 'ai_generated' ? 'AI Prompt' : 'Long → Shorts'}</span>
                    <span>•</span>
                    <span>{proj.language.toUpperCase()}</span>
                    {proj.duration > 0 && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="w-3 h-3" />
                          {Math.round(proj.duration)}s
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="px-2.5 py-1 bg-[#f5f5f5] border border-black text-[11px] font-bold uppercase text-black">
                    {proj.status.replace(/_/g, ' ')}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#FF4126]" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
