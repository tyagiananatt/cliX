import React, { useState } from 'react';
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
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/create-video', label: 'Create Video', icon: Sparkles },
  { to: '/clip-generator', label: 'Clip Generator', icon: Scissors },
  { to: '/editor', label: 'Editor', icon: Film },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/review', label: 'Review', icon: BookmarkCheck },
  { to: '/schedule', label: 'Schedule', icon: CalendarClock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const warmStudioTheme =
    ['/dashboard', '/clip-generator', '/create-video', '/projects', '/review', '/schedule', '/settings'].includes(
      location.pathname
    ) || location.pathname.startsWith('/editor');

  return (
    <div
      className={`clix-studio studio-shell min-h-screen bg-white text-black flex flex-col${
        warmStudioTheme ? ' studio-shell--warm' : ''
      }`}
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-black">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span className="font-black text-2xl tracking-[-0.05em] text-black">
              cli<b className="text-[#FF4126]">X</b>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest px-1.5 py-0.5 bg-black text-white">
              STUDIO
            </span>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden xl:flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap transition border-2 ${
                    isActive
                      ? 'bg-black text-white border-black'
                      : 'text-black border-transparent hover:border-black hover:bg-[#f5f5f5]'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('/clip-generator')}
              className="py-1.5 px-3 bg-[#FF4126] hover:bg-black text-white font-bold text-xs flex items-center gap-1.5 border-2 border-black transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Video</span>
            </button>

            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 bg-[#f5f5f5] border-2 border-black">
              <span className="text-xs font-bold text-black max-w-[110px] truncate">
                {user?.name}
              </span>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                title="Sign out"
                className="p-0.5 text-black hover:text-[#FF4126] transition"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="xl:hidden p-1.5 border-2 border-black bg-white text-black hover:bg-black hover:text-white transition"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Tablet / Mobile Dropdown Nav */}
        {mobileOpen && (
          <nav className="xl:hidden border-t-2 border-black bg-white px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 text-xs font-bold border-2 transition ${
                    isActive
                      ? 'bg-black text-white border-black'
                      : 'text-black border-black/20 hover:border-black hover:bg-[#f5f5f5]'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </NavLink>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                logout();
                navigate('/');
              }}
              className="md:hidden flex items-center gap-2 px-3 py-2 text-xs font-bold border-2 border-[#FF4126] text-black hover:bg-[#FF4126] hover:text-white transition"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              Sign out
            </button>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-white">{children}</main>
    </div>
  );
};
