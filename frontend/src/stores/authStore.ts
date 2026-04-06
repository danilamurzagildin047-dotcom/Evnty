import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';
import apiClient from '../api/client';

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface YooKassaStatus {
  yookassa_shop_id: string | null;
  yookassa_configured: boolean;
}

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

interface AuthState {
  user: User | null;
  tokens: Tokens | null;
  isAuthenticated: boolean;
  _hasHydrated: boolean;
  yookassaConfigured: boolean | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
  }) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  fetchUser: () => Promise<void>;
  fetchYookassaStatus: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      tokens: null,
      isAuthenticated: false,
      _hasHydrated: false,
      yookassaConfigured: null,

      login: async (email, password) => {
        const res = await apiClient.post('/auth/login', { email, password });
        set({ tokens: res.data, isAuthenticated: true });
        await get().fetchUser();
      },

      register: async (data) => {
        await apiClient.post('/auth/register', data);
      },

      logout: () => {
        const { tokens } = get();
        if (tokens) {
          apiClient
            .post('/auth/logout')
            .catch(() => {});
        }
        set({ user: null, tokens: null, isAuthenticated: false });
      },

      refreshToken: async () => {
        const { tokens } = get();
        if (!tokens) throw new Error('No tokens');

        const res = await axios.post('/api/auth/refresh', null, {
          headers: { Authorization: `Bearer ${tokens.refresh_token}` },
        });
        set({ tokens: res.data });
      },

      fetchUser: async () => {
        try {
          const res = await apiClient.get('/auth/me');
          set({ user: res.data, isAuthenticated: true });
        } catch {
          set({ user: null, isAuthenticated: false, tokens: null });
        }
      },

      fetchYookassaStatus: async () => {
        try {
          const res = await apiClient.get<YooKassaStatus>('/auth/me/yookassa');
          set({ yookassaConfigured: res.data.yookassa_configured });
        } catch {
          // не обновляем статус при ошибке
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        tokens: state.tokens,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.error('Ошибка восстановления auth-storage:', error);
        }
        queueMicrotask(() => useAuthStore.setState({ _hasHydrated: true }));
      },
    },
  ),
);
