import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, ChevronLeft, Info, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { bookingsApi, cardsApi, profilesApi, qk, servicesApi } from '@/api/marketplace';
import { CardPicker, defaultCardId } from '@/components/card-picker';
import { FormMessage } from '@/components/form-message';
import { HeaderBar } from '@/components/hero-header';
import { GlassIconButton } from '@/components/glass-icon-button';
import { Photo } from '@/components/photo';
import { Screen } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { Stepper } from '@/components/stepper';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatMoney, formatSlot } from '@/lib/format';
import { isE164 } from '@/lib/validation';

export default function ReserveScreen() {
  const { t } = useTranslation();
  const { id, slotId } = useLocalSearchParams<{ id: string; slotId: string }>();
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
  // null = untouched: fall back to the profile phone and the default card.
  const [phoneInput, setPhone] = useState<string | null>(null);
  const [cardChoice, setCardId] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);

  const phone = phoneInput ?? profile.data?.phone ?? '';
  const cardId = cardChoice ?? defaultCardId(cards.data);

  const reserve = useMutation({
    mutationFn: bookingsApi.reserve,
    onSuccess: async (booking) => {
      await client.invalidateQueries({ queryKey: ['bookings'] });
      await client.invalidateQueries({ queryKey: qk.slots(id, 'free') });
      router.replace({ pathname: '/bookings/[id]', params: { id: booking.id, justReserved: '1' } });
    },
    onError: (err) => {
      const e = toApiError(err);
      setPhoneError(e.fields.touristPhone);
      setFormError(errorMessage(e));
    },
  });

  if (service.isLoading || slots.isLoading) return <LoadingState />;
  if (!service.data)
    return <ErrorState error={service.error} onRetry={() => void service.refetch()} />;
  const s = service.data;
  const slot = slots.data?.find((x) => x.id === slotId);
  const total = s.priceAmount * guests;

  function submit() {
    const normalized = phone.replace(/[\s()-]/g, '');
    const phoneErr = isE164(normalized) ? undefined : t('form.invalidPhone');
    setPhoneError(phoneErr);
    setFormError(null);
    if (phoneErr) return;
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
      touristPhone: normalized,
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
            <Text variant="muted">
              {t('reserve.totalFor', {
                count: guests,
                price: formatMoney(s.priceAmount, s.currency),
              })}
            </Text>
            <Text className="font-display text-[22px]">{formatMoney(total, s.currency)}</Text>
          </View>
          <SubmitButton label={t('reserve.submit')} onPress={submit} loading={reserve.isPending} />
        </View>
      }
    >
      <View className="flex-row items-center gap-[14px] rounded-card border border-border bg-card p-2.5">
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

      <View className="gap-2">
        <Label>{t('reserve.when')}</Label>
        <View className="flex-row items-center gap-3 rounded-button border border-border bg-card p-[14px]">
          <Icon as={CalendarDays} size={18} className="text-sage" />
          <Text className="flex-1 font-sans-semibold text-[15px]">
            {slot ? formatSlot(slot.startsAt, slot.endsAt, s.city.timezone) : t('reserve.slotGone')}
          </Text>
        </View>
      </View>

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

      <TextField
        label={t('reserve.phone')}
        icon={Phone}
        value={phone}
        onChangeText={setPhone}
        error={phoneError}
        hint={t('reserve.phoneHint')}
        keyboardType="phone-pad"
        placeholder="+34 600 123 456"
        autoComplete="tel"
      />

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
