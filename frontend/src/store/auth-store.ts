import { isAxiosError } from 'axios';
import { create } from 'zustand';

import { authApi } from '@/api/auth';
import { configureApiAuth } from '@/api/client';
import type { PublicUser, RegisterInput } from '@/api/types';
import { queryClient } from '@/lib/query-client';
import { tokenStorage } from '@/lib/token-storage';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: Status;
  user: PublicUser | null;
  accessToken: string | null;
  /** On app start: restores the session from the stored refresh token, if any. */
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  /** Registers, then logs in with the same credentials (the API itself doesn't log you in). */
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Gets a new token pair; returns the new access token, or null and signs out. */
  refreshSession: () => Promise<string | null>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  user: null,
  accessToken: null,

  async bootstrap() {
    const token = await get().refreshSession();
    if (!token) return;
    try {
      const user = await authApi.me(token);
      set({ user, status: 'signedIn' });
    } catch {
      await signOutLocally(set);
    }
  },

  async login(email, password) {
    const { accessToken, refreshToken, user } = await authApi.login(email, password);
    await tokenStorage.setRefreshToken(refreshToken);
    set({ accessToken, user, status: 'signedIn' });
  },

  async register(input) {
    await authApi.register(input);
    await get().login(input.email, input.password);
  },

  async logout() {
    const refreshToken = await tokenStorage.getRefreshToken();
    // Sign out locally first, so a slow or offline server never keeps the user signed in.
    await signOutLocally(set);
    if (refreshToken) await authApi.logout(refreshToken).catch(() => {});
  },

  async refreshSession() {
    const stored = await tokenStorage.getRefreshToken();
    if (!stored) {
      set({ status: 'signedOut', user: null, accessToken: null });
      return null;
    }
    try {
      const { accessToken, refreshToken } = await authApi.refresh(stored);
      await tokenStorage.setRefreshToken(refreshToken);
      set({ accessToken });
      return accessToken;
    } catch (err) {
      // Only a rejected token ends the session; a network error keeps it for the next try.
      if (isAxiosError(err) && err.response?.status === 401) {
        await signOutLocally(set);
      } else if (get().status === 'loading') {
        set({ status: 'signedOut' });
      }
      return null;
    }
  },
}));

async function signOutLocally(set: (state: Partial<AuthState>) => void) {
  await tokenStorage.clear();
  // Never show one account's cached data to the next.
  queryClient.clear();
  set({ status: 'signedOut', user: null, accessToken: null });
}

configureApiAuth({
  getAccessToken: () => useAuthStore.getState().accessToken,
  refreshSession: () => useAuthStore.getState().refreshSession(),
});
