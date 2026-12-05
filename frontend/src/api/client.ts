import axios from 'axios';

import { config } from '@/lib/config';

/**
 * Jedina axios instanca u aplikaciji. Interceptori (Bearer token, automatski /auth/refresh)
 * dodaju se ovde u auth feature-u — vidi docs/adr/0004-frontend-expo-stack.md.
 */
export const api = axios.create({
  baseURL: config.apiUrl,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});
