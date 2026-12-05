import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clapperboard, Sparkles, Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { toast } from '../store/toastStore';

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, register, demoLogin, loading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
        toast.success('Signed in to CliX Studio!');
      } else {
        await register(name, email, password);
        toast.success('Account created! Welcome to CliX Studio.');
      }
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDemo = async () => {
    setError('');
    try {
      await demoLogin();
      toast.success('Signed in with Demo Account!');
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div
      className="min-h-screen bg-white text-black flex items-center justify-center px-4"
      style={{ fontFamily: "'Archivo', system-ui, sans-serif" }}
    >
      <div className="w-full max-w-md bg-white border-2 border-black p-8 shadow-[6px_6px_0_#000]">
        <div className="flex items-center justify-between mb-6 pb-4 border-b-2 border-black">
          <div>
            <h1 className="text-2xl font-black tracking-[-0.05em] text-black">
              cli<span className="text-[#FF4126]">X</span>
            </h1>
            <p className="text-xs font-semibold text-neutral-600">Short Video Creation Studio</p>
          </div>
          <span className="px-2 py-1 bg-black text-white text-[10px] font-bold uppercase tracking-widest">
            STUDIO
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 bg-[#f5f5f5] border-2 border-black mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 text-sm font-bold transition ${
              mode === 'login' ? 'bg-black text-white' : 'text-black hover:bg-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`py-2 text-sm font-bold transition ${
              mode === 'register' ? 'bg-black text-white' : 'text-black hover:bg-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#FF4126]/10 border-2 border-[#FF4126] text-black text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full px-3.5 py-2.5 bg-white border-2 border-black text-sm text-black focus:outline-none focus:border-[#FF4126]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="creator@example.com"
              className="w-full px-3.5 py-2.5 bg-white border-2 border-black text-sm text-black focus:outline-none focus:border-[#FF4126]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 bg-white border-2 border-black text-sm text-black focus:outline-none focus:border-[#FF4126]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-black hover:bg-[#FF4126] text-white font-bold text-sm flex items-center justify-center gap-2 border-2 border-black transition disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In to Studio' : 'Create Studio Account'}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t-2 border-black">
          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="w-full py-2.5 bg-white hover:bg-black hover:text-white border-2 border-black text-black font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4 text-[#FF4126]" />
            One-Click Demo Account
          </button>
        </div>
      </div>
    </div>
  );
};
