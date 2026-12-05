import { Tabs } from 'expo-router';
import { CalendarCheck, Home, PlusCircle, UserRound, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { TabBar } from '@/components/tab-bar';

export default function HostTabs() {
  const { t } = useTranslation();
  const items = {
    index: { label: t('tabs.home'), icon: Home },
    bookings: { label: t('tabs.bookings'), icon: CalendarCheck },
    new: { label: t('tabs.new'), icon: PlusCircle },
    earnings: { label: t('tabs.earnings'), icon: Wallet },
    me: { label: t('tabs.profile'), icon: UserRound },
  };
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} items={items} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bookings" />
      <Tabs.Screen name="new" />
      <Tabs.Screen name="earnings" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
