import { Redirect } from 'expo-router';

import { useAuthStore } from '@/store/auth-store';

/** Sends each role to its own home. */
export default function RoleHome() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'guide') return <Redirect href="/host" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/explore" />;
}
