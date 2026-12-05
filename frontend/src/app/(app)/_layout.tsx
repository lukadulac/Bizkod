import { Stack } from 'expo-router';

import { IS_WEB, isRoleAllowedHere } from '@/lib/platform-access';
import { useAuthStore } from '@/store/auth-store';

/**
 * Signed-in area. Each role gets its own group; detail screens (service, booking, cards…) are
 * shared and stack on top of the tabs.
 *
 * Platform split: tourists and hosts use the phone app, the admin console runs on the web. A role
 * on the wrong platform only sees the wrong-platform screen.
 */
const SHEET = {
  presentation: 'formSheet' as const,
  sheetGrabberVisible: true,
  sheetAllowedDetents: [0.92],
  sheetCornerRadius: 28,
};

export default function SignedInLayout() {
  const role = useAuthStore((s) => s.user?.role);
  const allowed = isRoleAllowedHere(role);
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'default', gestureEnabled: true }}>
      <Stack.Protected guard={role === 'tourist' && !IS_WEB}>
        <Stack.Screen name="(tourist)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'guide' && !IS_WEB}>
        <Stack.Screen name="host" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'admin' && IS_WEB}>
        <Stack.Screen name="admin" />
      </Stack.Protected>
      <Stack.Protected guard={!allowed}>
        <Stack.Screen name="wrong-platform" />
      </Stack.Protected>
      {/* Native sheets: on iOS 26+ they get the Liquid Glass sheet material and a grabber. */}
      <Stack.Screen name="city-picker" options={SHEET} />
      <Stack.Screen name="cards/add" options={SHEET} />
      <Stack.Screen name="report" options={SHEET} />
      <Stack.Screen name="propose-city" options={SHEET} />
    </Stack>
  );
}
