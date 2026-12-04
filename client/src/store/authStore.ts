import { create } from 'zustand';
import { apiFetch, getToken, setToken } from '../services/api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  fetchMe: () => Promise<void>;
  updateSettings: (patch: Partial<User>) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      set({ user: res.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true });
    try {
      const res = await apiFetch<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setToken(res.token);
      set({ user: res.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  demoLogin: async () => {
    set({ loading: true });
    try {
      const res = await apiFetch<{ token: string; user: User }>('/auth/demo-login', {
        method: 'POST',
      });
      setToken(res.token);
      set({ user: res.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  fetchMe: async () => {
    const token = getToken();
    if (!token) {
      set({ initialized: true, user: null });
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>('/auth/me');
      set({ user: res.user, initialized: true });
    } catch {
      setToken(null);
      set({ user: null, initialized: true });
    }
  },

  updateSettings: async (patch) => {
    const res = await apiFetch<{ user: User }>('/auth/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    set({ user: res.user });
  },

  logout: () => {
    setToken(null);
    set({ user: null });
  },
}));
