import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_KEY = 'bizkod.refreshToken';

/**
 * Only the refresh token is persisted; the access token lives in memory (ADR 0004).
 * Native: Keychain / Keystore through expo-secure-store. Web: localStorage (the accepted web
 * compromise; an httpOnly cookie would need backend changes).
 */
export const tokenStorage = {
  async getRefreshToken(): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return globalThis.localStorage?.getItem(REFRESH_KEY) ?? null;
      } catch {
        return null;
      }
    }
    return SecureStore.getItemAsync(REFRESH_KEY);
  },

  async setRefreshToken(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.setItem(REFRESH_KEY, token);
      } catch {
        // Private mode or blocked storage: the session just won't survive a reload.
      }
      return;
    }
    await SecureStore.setItemAsync(REFRESH_KEY, token);
  },

  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.removeItem(REFRESH_KEY);
      } catch {
        // Nothing to clear.
      }
      return;
    }
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  },
};
