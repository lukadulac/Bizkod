import axios from 'axios';

import { config } from '@/lib/config';

/**
 * The only axios instance in the app. Interceptors (Bearer token, automatic /auth/refresh)
 * are added here in the auth feature — see docs/adr/0004-frontend-expo-stack.md.
 */
export const api = axios.create({
  baseURL: config.apiUrl,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});
