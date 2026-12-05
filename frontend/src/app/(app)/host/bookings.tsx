import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { BookingsList } from '@/components/bookings-list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';

export default function HostBookingsScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  return (
    <Screen
      withTabBar
      onRefresh={() => void client.invalidateQueries({ queryKey: ['bookings'] })}
      header={
        <>
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('bookings.titleHost')}
          </Text>
          <Text className="text-primary-foreground/85">{t('bookings.subtitleHost')}</Text>
        </>
      }
    >
      <BookingsList role="guide" initialTab="action" />
    </Screen>
  );
}
