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
    <div className={`clix-studio studio-shell min-h-screen bg-white text-black flex${warmStudioTheme ? ' studio-shell--warm' : ''}`}>
      {/* Sidebar */}
      <aside className="clix-sidebar w-64 shrink-0 border-r-2 border-black bg-white flex flex-col justify-between hidden md:flex">
        <div>
          <div
            onClick={() => navigate('/dashboard')}
            className="h-16 px-5 flex items-center justify-between border-b-2 border-black cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="font-black text-2xl tracking-[-0.05em] text-black">
                Cli<b className="text-[#FF4126]">X</b>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 bg-black text-white">
                STUDIO
              </span>
            </div>
          </div>

          <div className="p-4">
            <button
              onClick={() => navigate('/clip-generator')}
              className="w-full py-2.5 px-3 bg-[#FF4126] hover:bg-black text-white font-bold text-sm flex items-center justify-center gap-2 border-2 border-black transition"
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
                  `flex items-center gap-3 px-3 py-2.5 text-sm font-bold transition border-2 ${
                    isActive
                      ? 'bg-black text-white border-black'
                      : 'text-black border-transparent hover:border-black hover:bg-[#f5f5f5]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t-2 border-black">
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#f5f5f5] border-2 border-black">
            <div className="min-w-0">
              <p className="text-xs font-bold text-black truncate">{user?.name}</p>
              <p className="text-[11px] text-neutral-600 truncate">{user?.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              title="Sign out"
              className="p-1.5 text-black hover:text-[#FF4126] transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="md:hidden h-14 px-4 border-b-2 border-black bg-white flex items-center justify-between">
          <div
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 cursor-pointer"
          >
            <span className="font-black text-xl tracking-[-0.05em] text-black">
              Cli<b className="text-[#FF4126]">X</b>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/clip-generator')}
              className="px-3 py-1.5 bg-[#FF4126] text-white border-2 border-black text-xs font-bold"
            >
              + New
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-white">{children}</main>
      </div>
    </div>
  );
};
