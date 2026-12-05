import { Tabs } from 'expo-router';
import { CalendarCheck, Map as MapIcon, Search, Sparkles, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import {
  FloatingTabBar,
  FloatingTabBarContext,
  type FloatingTabBarConfig,
} from '@/components/floating-tab-bar';

/**
 * Tourist tabs, the same on iOS, Android and web: a floating see-through bar with Bookings, a
 * centre Search button (fans out the AI assistant and Map) and Profile. The app opens on the Map,
 * the first screen. Home and Saved stay routes without a button: Saved is reached from Profile.
 */
export default function TouristTabs() {
  const { t } = useTranslation();
  const config: FloatingTabBarConfig = {
    left: [{ route: 'trips', icon: CalendarCheck, label: t('tabs.bookings') }],
    right: [{ route: 'me', icon: UserRound, label: t('tabs.profile') }],
    center: {
      icon: Search,
      label: t('tabBar.search'),
      choices: [
        { route: 'assistant', icon: Sparkles, label: t('tabBar.ai') },
        { route: 'map', icon: MapIcon, label: t('tabBar.map') },
      ],
    },
  };
  return (
    <FloatingTabBarContext.Provider value>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <FloatingTabBar {...props} config={config} />}
      >
        <Tabs.Screen name="map" />
        <Tabs.Screen name="explore" />
        <Tabs.Screen name="assistant" />
        <Tabs.Screen name="saved" />
        <Tabs.Screen name="trips" />
        <Tabs.Screen name="me" />
      </Tabs>
    </FloatingTabBarContext.Provider>
  );
}
