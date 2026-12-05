import { useQuery } from '@tanstack/react-query';

import { bookingsApi, qk } from '@/api/marketplace';
import type { BookingStatus } from '@/api/marketplace-types';

export type BookingTab = 'action' | 'upcoming' | 'past';

const TAB_STATUSES: Record<BookingTab, BookingStatus[]> = {
  action: ['pending', 'payment_failed'],
  upcoming: ['paid'],
  past: ['completed', 'declined', 'expired', 'canceled', 'no_show'],
};

/** The caller's bookings in one role, split into the three tabs used by both roles' lists. */
export function useBookings(role: 'tourist' | 'guide') {
  const query = useQuery({
    queryKey: qk.bookings({ role, limit: 100 }),
    queryFn: () => bookingsApi.list({ role, limit: 100 }),
  });
  const all = query.data?.bookings ?? [];
  const byTab = (tab: BookingTab) => all.filter((b) => TAB_STATUSES[tab].includes(b.status));
  return { query, all, byTab };
}
