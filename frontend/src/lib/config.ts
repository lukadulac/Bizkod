import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 4000;
const API_PATH = '/api';

/**
 * Backend address:
 * 1. EXPO_PUBLIC_API_URL if set (production, a different host).
 * 2. Web → localhost.
 * 3. Phone in dev → IP of the laptop running the Expo dev server (hostUri), so Expo Go works without setup.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  if (Platform.OS === 'web') return `http://localhost:${API_PORT}${API_PATH}`;

  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${devHost ?? 'localhost'}:${API_PORT}${API_PATH}`;
}

const apiUrl = resolveApiUrl();

export const config = {
  apiUrl,
  /** Server origin without /api, for the relative file URLs the API returns (/api/files/…). */
  apiOrigin: apiUrl.replace(/\/api$/, ''),
} as const;

/** Turns a relative API path such as `/api/files/<id>` into a full URL; full URLs pass through. */
export function absoluteUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return /^https?:\/\//.test(path) ? path : `${config.apiOrigin}${path}`;
}
