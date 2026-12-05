import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CalendarClock, CircleAlert, PlusCircle, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { bookingsApi, profilesApi, qk, servicesApi } from '@/api/marketplace';
import { BookingRow } from '@/components/booking-row';
import { HeaderBar } from '@/components/hero-header';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Screen, SectionTitle } from '@/components/screen';
import { ServiceStatusBadge } from '@/components/service-status';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useBookings } from '@/hooks/use-bookings';
import { formatMoney } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';

export default function HostHomeScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const services = useQuery({ queryKey: qk.myServices, queryFn: servicesApi.mine });
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });
  const earnings = useQuery({ queryKey: qk.earnings, queryFn: bookingsApi.earnings });
  const { query: bookings, byTab } = useBookings('guide');
  const waiting = byTab('action');
  const upcoming = byTab('upcoming');
  const active = (services.data ?? []).filter((s) => s.status === 'active').length;

  return (
    <Screen
      withTabBar
      refreshing={services.isRefetching}
      onRefresh={() => {
        void services.refetch();
        void bookings.refetch();
        void earnings.refetch();
      }}
      header={
        <>
          <HeaderBar
            title={
              <Text className="text-[14px] text-primary-foreground/80">
                {t('explore.greeting', { name: user?.firstName ?? '' })}
              </Text>
            }
          />
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('hostHome.title')}
          </Text>
          <View className="mt-1 flex-row gap-2">
            <Stat label={t('hostHome.requests')} value={String(waiting.length)} />
            <Stat label={t('hostHome.upcoming')} value={String(upcoming.length)} />
            <Stat
              label={t('hostHome.earned')}
              value={
                earnings.data
                  ? formatMoney(earnings.data.totalNetAmount, earnings.data.currency)
                  : '—'
              }
            />
          </View>
        </>
      }
    >
      {profile.data && profile.data.contactComplete === false ? (
        <Pressable
          onPress={() => router.push('/profile/edit')}
          className="flex-row items-start gap-3 rounded-button border border-destructive/25 bg-destructive/10 p-[14px]"
        >
          <Icon as={CircleAlert} size={18} className="text-destructive" />
          <View className="flex-1 gap-0.5">
            <Text className="font-sans-semibold text-[14px] text-destructive">
              {t('account.contactMissingTitle')}
            </Text>
            <Text className="text-[13px] leading-[19px] text-destructive">
              {t('account.contactMissingBody')}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {waiting.length ? (
        <View className="gap-3">
          <SectionTitle title={t('hostHome.waiting', { count: waiting.length })} />
          {waiting.slice(0, 3).map((b) => (
            <BookingRow key={b.id} booking={b} />
          ))}
          {waiting.length > 3 ? (
            <Button variant="link" size="link" onPress={() => router.navigate('/host/bookings')}>
              <Text>{t('hostHome.seeAll')}</Text>
            </Button>
          ) : null}
        </View>
      ) : null}

      <View className="gap-3">
        <SectionTitle
          title={t('hostHome.services', { active, total: services.data?.length ?? 0 })}
          action={
            <Button variant="link" size="link" onPress={() => router.navigate('/host/new')}>
              <Text>{t('hostHome.add')}</Text>
            </Button>
          }
        />
        {services.isLoading ? (
          <LoadingState />
        ) : services.error ? (
          <ErrorState error={services.error} onRetry={() => void services.refetch()} />
        ) : !services.data?.length ? (
          <EmptyState
            icon={Sparkles}
            title={t('hostHome.emptyTitle')}
            body={t('hostHome.emptyBody')}
            action={
              <Button onPress={() => router.navigate('/host/new')}>
                <Icon as={PlusCircle} size={16} className="text-primary-foreground" />
                <Text>{t('hostHome.createFirst')}</Text>
              </Button>
            }
          />
        ) : (
          <View className="gap-2.5">
            {services.data.map((s) => (
              <Pressable
                key={s.id}
                role="link"
                onPress={() => router.push({ pathname: '/manage/[id]', params: { id: s.id } })}
                className="flex-row items-center gap-[14px] rounded-button border border-border bg-card p-2.5 active:opacity-90"
              >
                <Photo
                  url={s.coverPhoto?.thumbnailUrl}
                  fallbackId={s.id}
                  className="h-[72px] w-[72px] rounded-[14px]"
                />
                <View className="min-w-0 flex-1 gap-1">
                  <Text numberOfLines={1} className="font-sans-semibold text-[15px]">
                    {s.title}
                  </Text>
                  <Text variant="muted" numberOfLines={1}>
                    {formatMoney(s.priceAmount, s.currency)} · {s.city.name}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <ServiceStatusBadge status={s.status} className="h-6 px-2" />
                    <Rating rating={s.rating} />
                  </View>
                </View>
                <Icon as={CalendarClock} size={18} className="text-sage" />
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-0.5 rounded-2xl border border-white/30 bg-white/10 px-3 py-2.5">
      <Text className="font-display text-[18px] text-primary-foreground" numberOfLines={1}>
        {value}
      </Text>
      <Text className="text-[11px] text-primary-foreground/75">{label}</Text>
    </View>
  );
}
