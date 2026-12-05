import { CalendarCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BookingRow } from '@/components/booking-row';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { useBookings, type BookingTab } from '@/hooks/use-bookings';

/** Tabbed booking list shared by the Tourist's Bookings and the Host's Bookings tab. */
export function BookingsList({
  role,
  initialTab = 'upcoming',
}: {
  role: 'tourist' | 'guide';
  initialTab?: BookingTab;
}) {
  const { t } = useTranslation();
  const { query, byTab } = useBookings(role);
  const [tab, setTab] = useState<BookingTab>(initialTab);
  const items = byTab(tab);

  return (
    <View className="gap-4">
      <Segmented
        value={tab}
        onChange={setTab}
        options={(['action', 'upcoming', 'past'] as const).map((value) => ({
          value,
          label: t(`bookings.tabs.${role}.${value}`),
          count: value === 'action' ? byTab('action').length : undefined,
        }))}
      />
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={CalendarCheck} title={t(`bookings.empty.${role}.${tab}`)} />
      ) : (
        <View className="gap-2.5">
          {items.map((b) => (
            <BookingRow key={b.id} booking={b} />
          ))}
        </View>
      )}
    </View>
  );
}
