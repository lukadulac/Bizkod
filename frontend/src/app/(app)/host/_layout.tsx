import { useQuery } from '@tanstack/react-query';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { bookingsApi, qk } from '@/api/marketplace';
import { THEME } from '@/lib/theme';

/**
 * Host tabs on the native tab bar (Liquid Glass on iOS 26+). "New" is a prominent tab: it stays
 * visible when the bar minimizes (iOS 27+). Bookings shows how many requests wait for an answer.
 * The web uses _layout.web.tsx.
 */
export default function HostTabs() {
  const { t } = useTranslation();
  const waiting = useQuery({
    queryKey: qk.bookings({ role: 'guide', status: 'pending', limit: 1 }),
    queryFn: () => bookingsApi.list({ role: 'guide', status: 'pending', limit: 1 }),
    refetchInterval: 60_000,
  });
  const pending = waiting.data?.total ?? 0;

  return (
    <NativeTabs
      minimizeBehavior="onScrollDown"
      tintColor={THEME.primary}
      iconColor={{ default: THEME.mutedForeground, selected: THEME.primary }}
      labelStyle={{
        default: { color: THEME.mutedForeground },
        selected: { color: THEME.primary, fontWeight: '600' },
      }}
      badgeBackgroundColor={THEME.destructive}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>{t('tabs.home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bookings">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar.badge.clock' }}
          md="event"
        />
        <NativeTabs.Trigger.Label>{t('tabs.bookings')}</NativeTabs.Trigger.Label>
        {pending > 0 ? (
          <NativeTabs.Trigger.Badge>
            {pending > 9 ? '9+' : String(pending)}
          </NativeTabs.Trigger.Badge>
        ) : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="new" prominent>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'plus.circle', selected: 'plus.circle.fill' }}
          md="add_circle"
        />
        <NativeTabs.Trigger.Label>{t('tabs.new')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="earnings">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'eurosign.circle', selected: 'eurosign.circle.fill' }}
          md="payments"
        />
        <NativeTabs.Trigger.Label>{t('tabs.earnings')}</NativeTabs.Trigger.Label>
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
