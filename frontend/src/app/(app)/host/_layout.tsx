import { useQuery } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { CalendarCheck, Plus, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { bookingsApi, qk } from '@/api/marketplace';
import {
  FloatingTabBar,
  FloatingTabBarContext,
  type FloatingTabBarConfig,
} from '@/components/floating-tab-bar';

/**
 * Host tabs: the same floating bar as Tourists, on iOS, Android and web. Bookings (the Host's main
 * screen: stats, requests, meetings and experiences, with the number of requests waiting for an
 * answer) on the left, a big New experience button in the centre, Profile (with Earnings) on the
 * right.
 */
export default function HostTabs() {
  const { t } = useTranslation();
  const waiting = useQuery({
    queryKey: qk.bookings({ role: 'guide', status: 'pending', limit: 1 }),
    queryFn: () => bookingsApi.list({ role: 'guide', status: 'pending', limit: 1 }),
    refetchInterval: 60_000,
  });

  const config: FloatingTabBarConfig = {
    left: [
      {
        route: 'index',
        icon: CalendarCheck,
        label: t('tabs.bookings'),
        badge: waiting.data?.total ?? 0,
      },
    ],
    right: [{ route: 'me', icon: UserRound, label: t('tabs.profile') }],
    center: { route: 'new', icon: Plus, label: t('tabBar.newExperience') },
  };
  return (
    <FloatingTabBarContext.Provider value>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <FloatingTabBar {...props} config={config} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="new" />
        <Tabs.Screen name="me" />
      </Tabs>
    </FloatingTabBarContext.Provider>
  );
}
