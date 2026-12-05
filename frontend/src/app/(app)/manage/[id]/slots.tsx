import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarX, ChevronLeft, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { qk, servicesApi } from '@/api/marketplace';
import { BookingStatusBadge } from '@/components/booking-status';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { Screen, SectionTitle } from '@/components/screen';
import { dayTimeToIso, SlotTimePicker, type DayTimes } from '@/components/slot-time-picker';
import { EmptyState, LoadingState } from '@/components/states';
import { Stepper } from '@/components/stepper';
import { SubmitButton } from '@/components/submit-button';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatSlot } from '@/lib/format';

/** The Guide's calendar for one Service: add Slots (repeat weekly) and remove free ones. */
export default function SlotsScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const service = useQuery({ queryKey: qk.service(id), queryFn: () => servicesApi.get(id) });
  const slots = useQuery({
    queryKey: qk.slots(id, 'manage'),
    queryFn: () => servicesApi.managedSlots(id),
  });
  const [start, setStart] = useState<DayTimes | null>(null);
  const [weeks, setWeeks] = useState(1);
  const times = start?.minutes.length ?? 0;
  const total = times * weeks;
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);

  const invalidate = () => client.invalidateQueries({ queryKey: ['services', id, 'slots'] });
  const add = useMutation({
    mutationFn: () =>
      servicesApi.addSlots(id, {
        startsAt: start!.minutes.map((m) => dayTimeToIso(start!.day, m)),
        repeatWeeks: weeks,
      }),
    onSuccess: async (created) => {
      await invalidate();
      setMessage({ text: t('slots.added', { count: created.length }), tone: 'success' });
      setStart(null);
      setWeeks(1);
    },
    onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
  });
  const remove = useMutation({
    mutationFn: servicesApi.removeSlot,
    onSuccess: invalidate,
    onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
  });

  if (service.isLoading || !service.data) return <LoadingState />;
  const s = service.data;

  return (
    <Screen
      header={
        <>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() => router.back()}
              />
            }
          />
          <Text variant="h2" className="text-primary-foreground">
            {t('slots.title')}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">
            {t('slots.subtitle', { title: s.title, minutes: s.durationMinutes })}
          </Text>
        </>
      }
    >
      <View className="gap-4 rounded-card bg-glass p-4 shadow-md shadow-ink/10">
        <Text variant="h3">{t('slots.addTitle')}</Text>
        <SlotTimePicker value={start} onChange={setStart} />
        <View className="flex-row items-center justify-between">
          <View className="flex-1 gap-0.5">
            <Label>{t('slots.repeat')}</Label>
            <Text variant="caption">{t('slots.repeatNote')}</Text>
          </View>
          <Stepper value={weeks} min={1} max={12} onChange={setWeeks} label={t('slots.repeat')} />
        </View>
        <FormMessage message={message?.text} tone={message?.tone} />
        <SubmitButton
          label={total > 1 ? t('slots.addMany', { count: total }) : t('slots.addOne')}
          loading={add.isPending}
          onPress={() => {
            if (!times) {
              setMessage({ text: t('slots.pickStart'), tone: 'error' });
              return;
            }
            add.mutate();
          }}
        />
        <Text variant="caption">{t('slots.overlapNote')}</Text>
      </View>

      <View className="gap-3">
        <SectionTitle title={t('slots.upcoming', { count: slots.data?.length ?? 0 })} />
        {slots.isLoading ? (
          <LoadingState />
        ) : !slots.data?.length ? (
          <EmptyState icon={CalendarX} title={t('slots.emptyTitle')} body={t('slots.emptyBody')} />
        ) : (
          <View className="gap-2">
            {slots.data.map((slot) => (
              <View
                key={slot.id}
                className="min-h-[60px] flex-row items-center gap-3 rounded-button bg-glass px-[14px] py-2 shadow-md shadow-ink/10"
              >
                <View className="flex-1 gap-1">
                  <Text className="font-sans-semibold text-[15px]">
                    {formatSlot(slot.startsAt, slot.endsAt, s.city.timezone)}
                  </Text>
                  {slot.booking ? (
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/bookings/[id]',
                          params: { id: slot.booking!.id },
                        })
                      }
                      className="flex-row items-center gap-2"
                    >
                      <BookingStatusBadge status={slot.booking.status} className="h-6 px-2" />
                      <Text variant="caption">
                        {t('booking.guests', { count: slot.booking.guestsCount })}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text variant="caption">{t('slots.free')}</Text>
                  )}
                </View>
                {!slot.booking ? (
                  <Pressable
                    role="button"
                    accessibilityLabel={t('slots.remove')}
                    onPress={() => remove.mutate(slot.id)}
                    className="h-11 w-11 items-center justify-center rounded-icon active:bg-muted"
                  >
                    <Icon as={Trash2} size={18} className="text-destructive" />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}
