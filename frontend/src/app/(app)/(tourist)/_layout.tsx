import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { THEME } from '@/lib/theme';

/**
 * Native tab bar (iOS UITabBarController / Android Material). On iOS 26+ the system draws it in
 * Liquid Glass, tints from the content behind it and minimizes it while scrolling down.
 * The web uses _layout.web.tsx (custom floating bar).
 */
export default function TouristTabs() {
  const { t } = useTranslation();
  return (
    <NativeTabs
      minimizeBehavior="onScrollDown"
      tintColor={THEME.primary}
      iconColor={{ default: THEME.mutedForeground, selected: THEME.primary }}
      labelStyle={{
        default: { color: THEME.mutedForeground },
        selected: { color: THEME.primary, fontWeight: '600' },
      }}
    >
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>{t('tabs.map')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} md="favorite" />
        <NativeTabs.Trigger.Label>{t('tabs.saved')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="trips">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar.badge.checkmark' }}
          md="event"
        />
        <NativeTabs.Trigger.Label>{t('tabs.bookings')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="person"
        />
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
