import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 4000;
const API_PATH = '/api';

/**
 * Adresa backenda:
 * 1. EXPO_PUBLIC_API_URL ako je postavljen (produkcija, drugačiji host).
 * 2. Web → localhost.
 * 3. Telefon u dev-u → IP laptopa sa kog radi Expo dev server (hostUri), da Expo Go radi bez podešavanja.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  if (Platform.OS === 'web') return `http://localhost:${API_PORT}${API_PATH}`;

  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${devHost ?? 'localhost'}:${API_PORT}${API_PATH}`;
}

export const config = {
  apiUrl: resolveApiUrl(),
} as const;
