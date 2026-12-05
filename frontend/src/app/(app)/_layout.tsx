import { Stack } from 'expo-router';

import { useAuthStore } from '@/store/auth-store';

/**
 * Signed-in area. Each role gets its own tab group; detail screens (service, booking, cards…) are
 * shared and stack on top of the tabs.
 */
const SHEET = {
  presentation: 'formSheet' as const,
  sheetGrabberVisible: true,
  sheetAllowedDetents: [0.92],
  sheetCornerRadius: 28,
};

export default function SignedInLayout() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'default', gestureEnabled: true }}>
      <Stack.Protected guard={role === 'tourist'}>
        <Stack.Screen name="(tourist)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'guide'}>
        <Stack.Screen name="host" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'admin'}>
        <Stack.Screen name="admin" />
      </Stack.Protected>
      {/* Native sheets: on iOS 26+ they get the Liquid Glass sheet material and a grabber. */}
      <Stack.Screen name="city-picker" options={SHEET} />
      <Stack.Screen name="cards/add" options={SHEET} />
      <Stack.Screen name="report" options={SHEET} />
      <Stack.Screen name="propose-city" options={SHEET} />
    </Stack>
  );
}
