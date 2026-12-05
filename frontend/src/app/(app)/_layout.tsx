import { Stack } from 'expo-router';

import { useAuthStore } from '@/store/auth-store';

/**
 * Signed-in area. Each role gets its own tab group; detail screens (service, booking, cards…) are
 * shared and stack on top of the tabs.
 */
export default function SignedInLayout() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={role === 'tourist'}>
        <Stack.Screen name="(tourist)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'guide'}>
        <Stack.Screen name="host" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'admin'}>
        <Stack.Screen name="admin" />
      </Stack.Protected>
    </Stack>
  );
}
