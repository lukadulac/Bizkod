import { api } from './client';
import type { PublicUser, RegisterInput, TokenPair } from './types';

// One function per endpoint of /api/auth (spec 0001).
export const authApi = {
  async register(input: RegisterInput) {
    const { data } = await api.post<{ user: PublicUser }>('/auth/register', input);
    return data.user;
  },

  async login(email: string, password: string) {
    const { data } = await api.post<TokenPair & { user: PublicUser }>('/auth/login', {
      email,
      password,
    });
    return data;
  },

  async refresh(refreshToken: string) {
    const { data } = await api.post<TokenPair>('/auth/refresh', { refreshToken });
    return data;
  },

  async logout(refreshToken: string) {
    await api.post('/auth/logout', { refreshToken });
  },

  async me(accessToken?: string) {
    const { data } = await api.get<{ user: PublicUser }>('/auth/me', {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
    return data.user;
  },

  async forgotPassword(email: string) {
    await api.post('/auth/forgot-password', { email });
  },

  async resetPassword(token: string, newPassword: string) {
    await api.post('/auth/reset-password', { token, newPassword });
  },
};
