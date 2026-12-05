import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarX, ChevronLeft, Info, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { bookingsApi, cardsApi, profilesApi, qk, servicesApi } from '@/api/marketplace';
import { CardPicker, defaultCardId } from '@/components/card-picker';
import { FormMessage } from '@/components/form-message';
import { FreeSlotPicker } from '@/components/free-slot-picker';
import { HeaderBar } from '@/components/hero-header';
import { GlassIconButton } from '@/components/glass-icon-button';
import { Photo } from '@/components/photo';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Stepper } from '@/components/stepper';
import { SubmitButton } from '@/components/submit-button';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatMoney } from '@/lib/format';

export default function ReserveScreen() {
  const { t } = useTranslation();
  // slotId (optional): a time already picked on the service page; the date can still change here.
  const { id, slotId: pickedSlotId } = useLocalSearchParams<{ id: string; slotId?: string }>();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();

  const service = useQuery({ queryKey: qk.service(id), queryFn: () => servicesApi.get(id) });
  const slots = useQuery({
    queryKey: qk.slots(id, 'free'),
    queryFn: () => servicesApi.freeSlots(id),
  });
  const cards = useQuery({ queryKey: qk.cards, queryFn: cardsApi.list });
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });

  const [guests, setGuests] = useState(1);
  const [slotChoice, setSlotId] = useState<string | null>(null);
  // null = untouched: fall back to the default card.
  const [cardChoice, setCardId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // The booking uses the phone on the Tourist's profile; there is no field to type it here.
  const phone = profile.data?.phone ?? null;
  const cardId = cardChoice ?? defaultCardId(cards.data);

  const reserve = useMutation({
    mutationFn: bookingsApi.reserve,
    onSuccess: async (booking) => {
      await client.invalidateQueries({ queryKey: ['bookings'] });
      await client.invalidateQueries({ queryKey: qk.slots(id, 'free') });
      router.replace({ pathname: '/bookings/[id]', params: { id: booking.id, justReserved: '1' } });
    },
    onError: (err) => setFormError(errorMessage(toApiError(err))),
  });

  if (service.isLoading || slots.isLoading) return <LoadingState />;
  if (!service.data)
    return <ErrorState error={service.error} onRetry={() => void service.refetch()} />;
  const s = service.data;
  const freeSlots = slots.data ?? [];
  const slot =
    freeSlots.find((x) => x.id === (slotChoice ?? pickedSlotId)) ??
    (slotChoice ? undefined : freeSlots[0]);
  // One price for the booking: the number of guests doesn't change it.
  const total = s.priceAmount;

  function submit() {
    setFormError(null);
    if (!phone) {
      setFormError(t('reserve.needPhone'));
      return;
    }
    if (!cardId) {
      setFormError(t('reserve.needCard'));
      return;
    }
    if (!slot) {
      setFormError(t('reserve.slotGone'));
      return;
    }
    reserve.mutate({
      slotId: slot.id,
      guestsCount: guests,
      paymentMethodId: cardId,
    });
  }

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
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('reserve.title')}
          </Text>
          <Text className="text-primary-foreground/85">{t('reserve.subtitle')}</Text>
        </>
      }
      footer={
        <View className="gap-2">
          <View className="flex-row items-baseline justify-between">
            <Text variant="muted">{t('reserve.flatPrice')}</Text>
            <Text className="font-display text-[22px]">{formatMoney(total, s.currency)}</Text>
          </View>
          <SubmitButton label={t('reserve.submit')} onPress={submit} loading={reserve.isPending} />
        </View>
      }
    >
      <View className="flex-row items-center gap-[14px] rounded-card bg-glass p-2.5 shadow-md shadow-ink/10">
        <Photo
          url={s.coverPhoto?.thumbnailUrl}
          fallbackId={s.id}
          className="h-[72px] w-[72px] rounded-[14px]"
        />
        <View className="flex-1 gap-1">
          <Text className="font-sans-semibold text-[15px]" numberOfLines={2}>
            {s.title}
          </Text>
          <Text variant="muted">
            {s.guide.firstName} · {s.city.name}
          </Text>
        </View>
      </View>

      {freeSlots.length ? (
        <View className="gap-1.5">
          <FreeSlotPicker
            slots={freeSlots}
            timeZone={s.city.timezone}
            value={slot?.id ?? null}
            onChange={setSlotId}
          />
          {s.city.timezone ? (
            <Text variant="caption">{t('services.localTime', { city: s.city.name })}</Text>
          ) : null}
        </View>
      ) : (
        <EmptyState
          icon={CalendarX}
          title={t('services.noSlots')}
          body={t('services.noSlotsBody')}
        />
      )}

      <View className="flex-row items-center justify-between">
        <View className="gap-0.5">
          <Label>{t('reserve.guests')}</Label>
          <Text variant="caption">{t('services.upToGuests', { count: s.maxGuests })}</Text>
        </View>
        <Stepper
          value={guests}
          min={1}
          max={s.maxGuests}
          onChange={setGuests}
          label={t('reserve.guests')}
        />
      </View>

      {/* The phone saved on the profile, shown so the Tourist knows what the Host will get. */}
      <View className="gap-2">
        <Label>{t('reserve.phone')}</Label>
        <Pressable
          role="link"
          onPress={() => router.push('/profile/edit')}
          className="flex-row items-center gap-3 rounded-button bg-glass p-[14px] shadow-md shadow-ink/10 active:opacity-90"
        >
          <Icon as={Phone} size={18} className="text-sage" />
          <Text className="flex-1 font-sans-semibold text-[15px]">
            {phone ?? t('reserve.noPhone')}
          </Text>
          <Text className="font-sans-semibold text-[13px] text-sage">{t('common.change')}</Text>
        </Pressable>
        <Text variant="caption">{t('reserve.phoneHint')}</Text>
      </View>

      {cards.isLoading ? (
        <LoadingState />
      ) : (
        <CardPicker cards={cards.data ?? []} value={cardId} onChange={setCardId} />
      )}

      <View className="flex-row gap-3 rounded-button bg-secondary p-[14px]">
        <Icon as={Info} size={18} className="mt-0.5" />
        <Text className="flex-1 text-[13px] leading-[19px]">{t('reserve.howItWorks')}</Text>
      </View>
      <FormMessage message={formError} />
    </Screen>
  );
}
