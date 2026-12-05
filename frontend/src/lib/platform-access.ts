import { Platform } from 'react-native';

import type { Role } from '@/api/types';

/** True in the browser build, false on iOS and Android. */
export const IS_WEB = Platform.OS === 'web';

/**
 * Which app a role uses: the admin console is web only; tourists and hosts use the phone app
 * (iOS / Android). This only shapes the UI. The backend still checks the role on every request.
 */
export function isRoleAllowedHere(role: Role | undefined): boolean {
  if (!role) return false;
  return IS_WEB ? role === 'admin' : role !== 'admin';
}
