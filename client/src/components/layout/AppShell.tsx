import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  Scissors,
  Film,
  FolderKanban,
  BookmarkCheck,
  CalendarClock,
  Settings,
  LogOut,
  Plus,
  Clapperboard,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/create-video', label: 'Create Video', icon: Sparkles },
  { to: '/clip-generator', label: 'AI Clip Generator', icon: Scissors },
  { to: '/editor', label: 'Video Editor', icon: Film },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/review', label: 'Review Queue', icon: BookmarkCheck },
  { to: '/schedule', label: 'Scheduled Posts', icon: CalendarClock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const warmStudioTheme = ['/dashboard', '/clip-generator', '/create-video', '/projects', '/review', '/schedule', '/settings'].includes(location.pathname) || location.pathname.startsWith('/editor');

  return (
    <div className={`studio-shell min-h-screen bg-[#09090d] text-zinc-100 flex${warmStudioTheme ? ' studio-shell--warm' : ''}`}>
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-[#1f1f2e] bg-[#0d0d14] flex flex-col justify-between hidden md:flex">
        <div>
          <div
            onClick={() => navigate('/dashboard')}
            className="h-16 px-5 flex items-center gap-2.5 border-b border-[#1f1f2e] cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Clapperboard className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-white">ClipForge</span>
              <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300">
                AI
              </span>
            </div>
          </div>

          <div className="p-4">
            <button
              onClick={() => navigate('/clip-generator')}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              Create New Video
            </button>
          </div>

          <nav className="px-3 space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-violet-500/15 text-violet-300 border border-violet-500/25'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#161621]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#1f1f2e]">
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-xl bg-[#14141f]">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-100 truncate">{user?.name}</p>
              <p className="text-[11px] text-zinc-500 truncate">{user?.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              title="Sign out"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden h-14 px-4 border-b border-[#1f1f2e] bg-[#0d0d14] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-violet-400" />
            <span className="font-bold">ClipForge AI</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/clip-generator')}
              className="px-3 py-1.5 rounded-lg bg-violet-600 text-xs font-medium"
            >
              + New
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto studio-grid-bg">{children}</main>
      </div>
    </div>
  );
};
