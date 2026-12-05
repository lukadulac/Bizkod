import { Redirect } from 'expo-router';

import { isRoleAllowedHere } from '@/lib/platform-access';
import { useAuthStore } from '@/store/auth-store';

/** Sends each role to its own home, or to the wrong-platform screen (admin on a phone, etc.). */
export default function RoleHome() {
  const role = useAuthStore((s) => s.user?.role);
  if (!isRoleAllowedHere(role)) return <Redirect href="/wrong-platform" />;
  if (role === 'guide') return <Redirect href="/host" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/explore" />;
}
