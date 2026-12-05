import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Copy,
  Trash2,
  Edit3,
  ExternalLink,
  Plus,
  Check,
  X,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { toast } from '../store/toastStore';
import type { Project } from '../types';

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: Project[] }>('/projects');
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleRename = async (id: string) => {
    if (!renameText.trim()) return;
    await apiFetch(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: renameText.trim() }),
    });
    setRenamingId(null);
    await load();
  };

  const handleDuplicate = async (id: string) => {
    await apiFetch(`/projects/${id}/duplicate`, { method: 'POST' });
    toast.success('Project duplicated!');
    await load();
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/projects/${id}`, { method: 'DELETE' });
    toast.info('Project deleted.');
    await load();
  };

  return (
    <div className="themed-tool-page themed-tool-page--projects max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-violet-400" />
            My Projects
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Reopen, rename, duplicate, or delete your short-video projects.
          </p>
        </div>
        <button
          onClick={() => navigate('/clip-generator')}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Loading projects...</p>
      ) : projects.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#12121b] border border-[#222234] text-center text-zinc-400 text-sm">
          No projects created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div
              key={p._id}
              className="p-5 rounded-2xl bg-[#12121b] border border-[#222234] flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 font-medium">
                    {p.type === 'ai_generated' ? 'AI Generated' : 'Long → Short'}
                  </span>
                  <span className="uppercase text-zinc-500 font-mono">{p.status}</span>
                </div>

                {renamingId === p._id ? (
                  <div className="flex items-center gap-1.5 mt-2">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="flex-1 px-2.5 py-1 rounded-lg bg-[#0b0b11] border border-violet-500 text-sm text-white"
                    />
                    <button
                      onClick={() => handleRename(p._id)}
                      className="p-1.5 rounded-lg bg-emerald-600 text-white"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setRenamingId(null)}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <h3 className="font-semibold text-base text-white truncate">{p.title}</h3>
                )}

                <p className="text-xs text-zinc-500 mt-1">
                  {Math.round(p.duration || 0)}s • {p.language.toUpperCase()} • Updated{' '}
                  {new Date(p.updatedAt).toLocaleDateString()}
                </p>
              </div>

              <div className="pt-3 border-t border-[#1e1e2e] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setRenamingId(p._id);
                      setRenameText(p.title);
                    }}
                    title="Rename"
                    className="p-2 rounded-lg bg-[#181825] text-zinc-400 hover:text-white"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDuplicate(p._id)}
                    title="Duplicate"
                    className="p-2 rounded-lg bg-[#181825] text-zinc-400 hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(p._id)}
                    title="Delete"
                    className="p-2 rounded-lg bg-[#181825] text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {p.type === 'long_to_short' && (
                    <button
                      onClick={() => navigate(`/clip-generator?project=${p._id}`)}
                      className="px-3 py-1.5 rounded-lg bg-[#1b1b29] text-xs font-medium text-zinc-200"
                    >
                      Clips
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/editor/${p._id}`)}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1"
                  >
                    Editor
                    <ExternalLink className="w-3 h-3" />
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
