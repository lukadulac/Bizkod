import { Tabs } from 'expo-router';
import { CalendarCheck, Compass, Heart, Map, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { TabBar } from '@/components/tab-bar';

export default function TouristTabs() {
  const { t } = useTranslation();
  const items = {
    explore: { label: t('tabs.home'), icon: Compass },
    map: { label: t('tabs.map'), icon: Map },
    saved: { label: t('tabs.saved'), icon: Heart },
    trips: { label: t('tabs.bookings'), icon: CalendarCheck },
    me: { label: t('tabs.profile'), icon: UserRound },
  };
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} items={items} />}
    >
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="saved" />
      <Tabs.Screen name="trips" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
