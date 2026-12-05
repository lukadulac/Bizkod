import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { config } from '@/lib/config';

/** The only axios instance in the app (ADR 0004). */
export const api = axios.create({
  baseURL: config.apiUrl,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * The auth store plugs itself in here, so the client never imports the store (no import cycle).
 * - getAccessToken: current access token, or null.
 * - refreshSession: gets a new access token with the refresh token; null if the session is over.
 */
interface AuthHooks {
  getAccessToken: () => string | null;
  refreshSession: () => Promise<string | null>;
}

let hooks: AuthHooks | null = null;
export function configureApiAuth(next: AuthHooks) {
  hooks = next;
}

// Endpoints that must never trigger a refresh-and-retry (they are how you get or lose a session).
const NO_REFRESH = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.request.use((request) => {
  const token = hooks?.getAccessToken();
  if (token && !request.headers.Authorization) request.headers.Authorization = `Bearer ${token}`;
  return request;
});

// One refresh at a time: requests that fail together wait for the same refresh.
let refreshing: Promise<string | null> | null = null;

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const request = error.config as RetriableConfig | undefined;
  const isAuthCall = NO_REFRESH.some((path) => request?.url?.startsWith(path));
  if (error.response?.status !== 401 || !request || request._retried || isAuthCall || !hooks) {
    throw error;
  }

  refreshing ??= hooks.refreshSession().finally(() => {
    refreshing = null;
  });
  const token = await refreshing;
  if (!token) throw error;

  request._retried = true;
  request.headers.Authorization = `Bearer ${token}`;
  return api(request);
});
