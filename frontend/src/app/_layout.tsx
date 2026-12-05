import '../global.css';
import '@/i18n';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { queryClient } from '@/lib/query-client';
import { NAV_THEME } from '@/lib/theme';
import { useAuthStore } from '@/store/auth-store';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Fonts from the design: Inter for text, Space Grotesk for headings and CTAs.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  const status = useAuthStore((s) => s.status);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const ready = (fontsLoaded || !!fontError) && status !== 'loading';

  // Restore the session from the stored refresh token while the splash screen is up.
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  const signedIn = status === 'signedIn';

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={NAV_THEME}>
        {/* Every screen in the design starts with the dark green header. */}
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          {/* Route guards: each group only exists for the matching session state. */}
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Screen name="ui-kit" />
        </Stack>
        {/* Renders dialogs, popovers and menus from React Native Reusables above every screen. Keep it last. */}
        <PortalHost />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
