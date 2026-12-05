import React, { useEffect, useState } from 'react';
import { Settings, CheckCircle2, KeyRound } from 'lucide-react';
import { apiFetch } from '../services/api';
import { toast } from '../store/toastStore';
import { useAuthStore } from '../store/authStore';
import type { AiProvider } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, updateSettings } = useAuthStore();
  const [name, setName] = useState(user?.name || '');
  const [provider, setProvider] = useState<AiProvider>(user?.preferredAiProvider || 'gemini');
  const [language, setLanguage] = useState<'en' | 'hi'>(user?.preferredLanguage || 'en');
  const [saved, setSaved] = useState(false);
  const [providerStatus, setProviderStatus] = useState<
    Array<{ id: string; name: string; configured: boolean }>
  >([]);

  useEffect(() => {
    apiFetch<{ providers: Array<{ id: string; name: string; configured: boolean }> }>('/ai/providers')
      .then((res) => setProviderStatus(res.providers))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      name,
      preferredAiProvider: provider,
      preferredLanguage: language,
    });
    setSaved(true);
    toast.success('Studio settings saved!');
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="themed-tool-page themed-tool-page--settings max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-violet-400" />
          Studio Settings
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Configure your default AI provider, caption language, and profile preferences.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="p-6 rounded-2xl bg-[#12121b] border border-[#222234] space-y-4"
      >
        <div>
          <label className="text-xs text-zinc-400">Display Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-zinc-400">Default AI Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as AiProvider)}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI GPT</option>
              <option value="claude">Anthropic Claude</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-zinc-400">Default Caption Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-[#0b0b11] border border-[#26263a] text-sm text-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white"
          >
            Save Preferences
          </button>
          {saved && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
        </div>
      </form>

      <div className="p-6 rounded-2xl bg-[#12121b] border border-[#222234] space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-cyan-400" />
          Backend AI Provider Keys Status
        </h2>
        <p className="text-xs text-zinc-400">
          API keys are securely stored on the backend in <code>.env</code> and never exposed to the
          browser. When unconfigured, ClipForge AI uses its local logical-boundary analyzer.
        </p>
        <div className="space-y-2 pt-2">
          {providerStatus.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between p-3 rounded-xl bg-[#171724] text-xs"
            >
              <span className="font-medium text-white">{p.name}</span>
              <span
                className={`px-2 py-0.5 rounded-full font-medium ${
                  p.configured
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-zinc-700/40 text-zinc-400'
                }`}
              >
                {p.configured ? 'API Key Configured' : 'Demo / Local Fallback'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
