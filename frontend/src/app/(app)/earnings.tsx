import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronLeft, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { bookingsApi, qk } from '@/api/marketplace';
import { BookingStatusBadge } from '@/components/booking-status';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Text } from '@/components/ui/text';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function EarningsScreen() {
  const { t } = useTranslation();
  const earnings = useQuery({ queryKey: qk.earnings, queryFn: bookingsApi.earnings });
  const data = earnings.data;

  return (
    <Screen
      refreshing={earnings.isRefetching}
      onRefresh={() => void earnings.refetch()}
      header={
        <>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/host/me'))}
              />
            }
          />
          <Text className="text-[14px] text-primary-foreground/80">{t('earnings.eyebrow')}</Text>
          <Text variant="h1" className="text-[36px] leading-[40px] text-primary-foreground">
            {data ? formatMoney(data.totalNetAmount, data.currency) : '—'}
          </Text>
          <Text className="text-primary-foreground/85">{t('earnings.subtitle')}</Text>
        </>
      }
    >
      {earnings.isLoading ? (
        <LoadingState />
      ) : earnings.error ? (
        <ErrorState error={earnings.error} onRetry={() => void earnings.refetch()} />
      ) : !data?.bookings.length ? (
        <EmptyState icon={Wallet} title={t('earnings.emptyTitle')} body={t('earnings.emptyBody')} />
      ) : (
        <View className="rounded-card bg-glass shadow-md shadow-ink/10">
          {data.bookings.map((row, i) => (
            <Pressable
              key={row.bookingId}
              onPress={() =>
                router.push({ pathname: '/bookings/[id]', params: { id: row.bookingId } })
              }
              className={cn(
                'flex-row items-center gap-3 px-[14px] py-3 active:bg-muted/60',
                i > 0 && 'border-t border-muted',
              )}
            >
              <View className="flex-1 gap-1">
                <Text numberOfLines={1} className="font-sans-semibold text-[15px]">
                  {row.service.title}
                </Text>
                <View className="flex-row items-center gap-2">
                  <Text variant="caption">{formatDate(row.slotStartsAt)}</Text>
                  <BookingStatusBadge status={row.status} className="h-6 px-2" />
                </View>
              </View>
              <View className="items-end gap-0.5">
                <Text
                  className={cn(
                    'font-display text-[16px]',
                    row.refunded && 'text-muted-foreground line-through',
                  )}
                >
                  {formatMoney(row.netAmount, row.currency)}
                </Text>
                <Text variant="caption">
                  {row.refunded
                    ? t('earnings.refunded')
                    : t('earnings.fee', { fee: formatMoney(row.platformFeeAmount, row.currency) })}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <Text variant="caption" className="text-center">
        {t('earnings.note')}
      </Text>
    </Screen>
  );
}
