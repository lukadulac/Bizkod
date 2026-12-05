import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarX, ChevronLeft, Clock, Flag, MapPin, Settings2, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { qk, reviewsApi, servicesApi } from '@/api/marketplace';
import { GlassIconButton } from '@/components/glass-icon-button';
import { GuideBlock } from '@/components/guide-block';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { ReviewList } from '@/components/review-list';
import { SectionTitle } from '@/components/screen';
import { FavoriteButton } from '@/components/service-cards';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatDate, formatDuration, formatMoney, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

export default function ServiceDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const [slotId, setSlotId] = useState<string | null>(null);

  const service = useQuery({ queryKey: qk.service(id), queryFn: () => servicesApi.get(id) });
  const slots = useQuery({
    queryKey: qk.slots(id, 'free'),
    queryFn: () => servicesApi.freeSlots(id),
  });
  const reviews = useQuery({
    queryKey: qk.serviceReviews(id),
    queryFn: () => reviewsApi.ofService(id),
  });

  if (service.isLoading) return <LoadingState />;
  if (service.error || !service.data) {
    return (
      <View className="flex-1 justify-center bg-background px-5">
        <ErrorState error={service.error} onRetry={() => void service.refetch()} />
      </View>
    );
  }

  const s = service.data;
  const tz = s.city.timezone;
  const isOwner = user?.id === s.guide.id;
  const canBook = user?.role === 'tourist' && s.status === 'active';
  const photos = s.photos.length ? s.photos : [null];
  const freeSlots = (slots.data ?? []).slice(0, 24);

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: canBook ? 24 : insets.bottom + 32 }}>
        <View className="relative h-[320px]">
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {photos.map((p, i) => (
              <Photo
                key={p?.id ?? i}
                url={p?.url}
                fallbackId={s.id}
                className="h-[320px]"
                style={{ width }}
              />
            ))}
          </ScrollView>
          <View
            className="absolute left-5 right-5 flex-row justify-between"
            style={{ top: insets.top + 8 }}
          >
            <GlassIconButton
              icon={ChevronLeft}
              accessibilityLabel={t('common.back')}
              onPress={() => router.back()}
              variant="clear"
            />
            <FavoriteButton serviceId={s.id} className="h-11 w-11 rounded-icon" />
          </View>
          {photos.length > 1 ? (
            <Badge variant="scrim" className="absolute bottom-3 right-5">
              <Text>{t('services.photos', { count: photos.length })}</Text>
            </Badge>
          ) : null}
        </View>

        <View className="-mt-4 gap-6 rounded-t-[24px] bg-background px-5 pt-5">
          <View className="gap-2.5">
            <View className="flex-row flex-wrap gap-2">
              {s.categories.map((c) => (
                <Badge key={c.id} variant={c.kind === 'theme' ? 'secondary' : 'outline'}>
                  <Text>{c.name}</Text>
                </Badge>
              ))}
              {s.status !== 'active' ? (
                <Badge variant="accent">
                  <Text>{t(`serviceStatus.${s.status}`)}</Text>
                </Badge>
              ) : null}
            </View>
            <Text variant="h1" className="text-[28px] leading-[32px]">
              {s.title}
            </Text>
            <Rating rating={s.rating} />
            <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
              <Meta icon={MapPin} text={`${s.city.name}, ${s.city.country.name}`} />
              <Meta icon={Clock} text={formatDuration(s.durationMinutes)} />
              <Meta icon={Users} text={t('services.upToGuests', { count: s.maxGuests })} />
            </View>
          </View>

          {isOwner ? (
            <Button
              variant="secondary"
              onPress={() => router.push({ pathname: '/manage/[id]', params: { id: s.id } })}
            >
              <Icon as={Settings2} size={18} />
              <Text>{t('services.manage')}</Text>
            </Button>
          ) : null}

          <GuideBlock guide={s.guide} />

          <View className="gap-2">
            <SectionTitle title={t('services.about')} />
            <Text className="text-[15px] leading-[23px] text-foreground">{s.description}</Text>
          </View>

          <View className="gap-2">
            <SectionTitle title={t('services.meetingPoint')} />
            <View className="flex-row items-start gap-3 rounded-button bg-glass p-[14px] shadow-md shadow-ink/10">
              <Icon as={MapPin} size={18} className="mt-0.5 text-sage" />
              <Text className="flex-1 text-[14px] leading-[21px]">{s.meetingPoint}</Text>
            </View>
            <Text variant="caption">{t('services.meetingPointNote')}</Text>
          </View>

          <View className="gap-3">
            <SectionTitle title={t('services.freeSlots')} />
            {slots.isLoading ? (
              <LoadingState />
            ) : freeSlots.length === 0 ? (
              <EmptyState
                icon={CalendarX}
                title={t('services.noSlots')}
                body={t('services.noSlotsBody')}
              />
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {freeSlots.map((slot) => {
                  const active = slot.id === slotId;
                  return (
                    <Pressable
                      key={slot.id}
                      role="radio"
                      aria-checked={active}
                      disabled={!canBook}
                      onPress={() => setSlotId(slot.id)}
                      style={{ width: (width - 40 - 16) / 3 }}
                      className={cn(
                        'items-center gap-0.5 rounded-[14px] border py-2.5',
                        active ? 'border-primary bg-primary' : 'border-border bg-card',
                      )}
                    >
                      <Text
                        className={cn(
                          'text-[12px]',
                          active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                        )}
                      >
                        {formatDate(slot.startsAt, tz)}
                      </Text>
                      <Text
                        className={cn(
                          'font-display text-[16px]',
                          active ? 'text-primary-foreground' : 'text-foreground',
                        )}
                      >
                        {formatTime(slot.startsAt, tz)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {tz ? (
              <Text variant="caption">{t('services.localTime', { city: s.city.name })}</Text>
            ) : null}
          </View>

          <View className="gap-3">
            <SectionTitle title={t('services.reviews', { count: reviews.data?.total ?? 0 })} />
            {reviews.data?.reviews.length ? (
              <ReviewList reviews={reviews.data.reviews} />
            ) : (
              <Text variant="muted">{t('services.noReviews')}</Text>
            )}
          </View>

          {user && !isOwner ? (
            <Button
              variant="ghost"
              size="sm"
              className="self-center"
              onPress={() => router.push({ pathname: '/report', params: { serviceId: s.id } })}
            >
              <Icon as={Flag} size={14} className="text-muted-foreground" />
              <Text className="text-muted-foreground">{t('report.reportService')}</Text>
            </Button>
          ) : null}
        </View>
      </ScrollView>

      {canBook ? (
        <View
          className="flex-row items-center gap-4 border-t border-border bg-background px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <View>
            <Text className="font-display text-[22px]">
              {formatMoney(s.priceAmount, s.currency)}
            </Text>
            <Text variant="caption">{t('services.perBookingShort')}</Text>
          </View>
          <View className="flex-1">
            <SubmitButton
              label={freeSlots.length ? t('services.reserve') : t('services.noSlots')}
              disabled={!freeSlots.length}
              onPress={() =>
                // The date and time are chosen on the reserve screen; a time picked here is preselected.
                router.push({
                  pathname: '/reserve/[id]',
                  params: slotId ? { id: s.id, slotId } : { id: s.id },
                })
              }
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Meta({ icon, text }: { icon: typeof Clock; text: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon as={icon} size={15} className="text-sage" />
      <Text className="text-[14px] text-muted-foreground">{text}</Text>
    </View>
  );
}
