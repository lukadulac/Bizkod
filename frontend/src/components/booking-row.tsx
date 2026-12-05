import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { BookingListItem } from '@/api/marketplace-types';
import { BookingStatusBadge } from '@/components/booking-status';
import { Photo } from '@/components/photo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatMoney, formatSlot } from '@/lib/format';

/** One booking in a list, from the caller's side (Guide sees the Tourist, Tourist sees the Guide). */
export function BookingRow({ booking }: { booking: BookingListItem }) {
  const { t } = useTranslation();
  const other = booking.myRole === 'guide' ? booking.tourist : booking.guide;
  return (
    <Pressable
      role="link"
      onPress={() => router.push({ pathname: '/bookings/[id]', params: { id: booking.id } })}
      className="flex-row items-center gap-[14px] rounded-button bg-glass p-3 shadow-md shadow-ink/10 active:opacity-90"
    >
      <Photo
        url={booking.service.coverPhoto?.thumbnailUrl}
        fallbackId={booking.service.id}
        className="h-[60px] w-[60px] rounded-[14px]"
      />
      <View className="min-w-0 flex-1 gap-1">
        <Text numberOfLines={1} className="font-sans-semibold text-[15px]">
          {booking.service.title}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {formatSlot(booking.slot.startsAt, booking.slot.endsAt, booking.service.city.timezone)}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {booking.myRole === 'guide'
            ? t('bookings.guestLine', { name: other.firstName, count: booking.guestsCount })
            : t('bookings.hostLine', { name: other.firstName, count: booking.guestsCount })}
          {' · '}
          {formatMoney(
            booking.myRole === 'guide' && booking.guideAmount !== undefined
              ? booking.guideAmount
              : booking.totalAmount,
            booking.currency,
          )}
        </Text>
        <View className="flex-row pt-0.5">
          <BookingStatusBadge status={booking.status} className="h-[26px] px-2.5" />
        </View>
      </View>
      <Icon as={ChevronRight} size={18} className="text-sage" />
    </Pressable>
  );
}
