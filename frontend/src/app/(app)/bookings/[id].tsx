import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, ChevronLeft, Flag, MapPin, Star, Users } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { bookingsApi, cardsApi, qk } from '@/api/marketplace';
import type { Booking } from '@/api/marketplace-types';
import { BookingStatusBadge } from '@/components/booking-status';
import { CardPicker, cardLabel } from '@/components/card-picker';
import { ContactCard } from '@/components/contact-card';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { GuideBlock } from '@/components/guide-block';
import { HeaderBar } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { ReviewList } from '@/components/review-list';
import { Screen, SectionTitle } from '@/components/screen';
import { ErrorState, LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { confirm } from '@/lib/confirm';
import { formatDate, formatMoney, formatRelative, formatSlot, formatTime } from '@/lib/format';

export default function BookingScreen() {
  const { t } = useTranslation();
  const { id, justReserved } = useLocalSearchParams<{ id: string; justReserved?: string }>();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(
    justReserved ? { text: t('booking.reserved'), tone: 'success' } : null,
  );
  const [payCardId, setPayCardId] = useState<string | null>(null);
  // Read the clock once per visit (render must stay pure); pull to refresh updates the booking.
  const [now] = useState(() => Date.now());

  const booking = useQuery({ queryKey: qk.booking(id), queryFn: () => bookingsApi.get(id) });
  const b = booking.data;
  const isTourist = b?.myRole === 'tourist';
  const cards = useQuery({
    queryKey: qk.cards,
    queryFn: cardsApi.list,
    enabled: isTourist && b?.status === 'payment_failed',
  });

  const refresh = async (next?: Booking) => {
    if (next) client.setQueryData(qk.booking(id), next);
    await client.invalidateQueries({ queryKey: ['bookings'] });
    await client.invalidateQueries({ queryKey: qk.earnings });
  };
  const onError = (err: unknown) =>
    setMessage({ text: errorMessage(toApiError(err)), tone: 'error' });

  const accept = useMutation({
    mutationFn: () => bookingsApi.accept(id),
    onSuccess: async ({ booking: next, payment }) => {
      await refresh(next);
      setMessage(
        payment.ok
          ? { text: t('booking.acceptedPaid'), tone: 'success' }
          : {
              text: t('booking.acceptedFailed', {
                code: t(`paymentFailure.${payment.failureCode ?? 'other'}`, {
                  defaultValue: payment.failureCode ?? '',
                }),
              }),
              tone: 'error',
            },
      );
    },
    onError,
  });
  const decline = useMutation({
    mutationFn: () => bookingsApi.decline(id),
    onSuccess: (next) => refresh(next),
    onError,
  });
  const pay = useMutation({
    mutationFn: () => bookingsApi.pay(id, payCardId ? { paymentMethodId: payCardId } : {}),
    onSuccess: async (next) => {
      await refresh(next);
      setMessage({ text: t('booking.paid'), tone: 'success' });
    },
    onError,
  });
  const cancel = useMutation({
    mutationFn: () => bookingsApi.cancel(id),
    onSuccess: async ({ booking: next, refunded }) => {
      await refresh(next);
      setMessage({
        text: refunded ? t('booking.canceledRefunded') : t('booking.canceled'),
        tone: 'success',
      });
    },
    onError,
  });
  const noShow = useMutation({
    mutationFn: () => bookingsApi.noShow(id),
    onSuccess: async (next) => {
      await refresh(next);
      setMessage({ text: t('booking.noShowReported'), tone: 'success' });
    },
    onError,
  });

  if (booking.isLoading) return <LoadingState />;
  if (!b) return <ErrorState error={booking.error} onRetry={() => void booking.refetch()} />;

  const tz = b.service.city.timezone;
  const counterpart = isTourist ? b.guide : b.tourist;
  const counterpartName = `${counterpart.firstName} ${counterpart.lastName}`;
  const canCancel = b.status === 'pending' || b.status === 'payment_failed' || b.status === 'paid';
  const freeCancel = new Date(b.freeCancellationUntil).getTime() > now;

  async function askCancel() {
    const body =
      b!.status !== 'paid'
        ? t('booking.cancelFree')
        : isTourist
          ? freeCancel
            ? t('booking.cancelRefund')
            : t('booking.cancelNoRefund')
          : t('booking.cancelGuide');
    if (
      await confirm(
        t('booking.cancelTitle'),
        body,
        t('booking.cancelConfirm'),
        t('common.keep'),
        true,
      )
    )
      cancel.mutate();
  }

  return (
    <Screen
      onRefresh={() => void booking.refetch()}
      refreshing={booking.isRefetching}
      header={
        <>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              />
            }
          />
          <View className="flex-row">
            <BookingStatusBadge status={b.status} className="border-white/30" />
          </View>
          <Text variant="h2" className="text-[24px] leading-[28px] text-primary-foreground">
            {b.service.title}
          </Text>
          <Text className="text-[14px] leading-[21px] text-primary-foreground/85">
            {statusLine(b, t)}
          </Text>
        </>
      }
    >
      <FormMessage message={message?.text} tone={message?.tone} />

      <View className="gap-3 rounded-card bg-glass p-[14px] shadow-md shadow-ink/10">
        <View className="flex-row items-center gap-3">
          <Photo
            url={b.service.coverPhoto?.thumbnailUrl}
            fallbackId={b.service.id}
            className="h-14 w-14 rounded-[14px]"
          />
          <Text
            className="flex-1 font-sans-semibold text-[15px]"
            numberOfLines={2}
            onPress={() =>
              router.push({ pathname: '/services/[id]', params: { id: b.service.id } })
            }
          >
            {b.service.title}
          </Text>
        </View>
        <Row icon={CalendarDays} text={formatSlot(b.slot.startsAt, b.slot.endsAt, tz)} />
        <Row icon={Users} text={t('booking.guests', { count: b.guestsCount })} />
        <Row icon={MapPin} text={`${b.service.meetingPoint} · ${b.service.city.name}`} />
        <View className="h-px bg-muted" />
        <View className="flex-row justify-between">
          <Text variant="muted">
            {t('booking.total', {
              count: b.guestsCount,
              price: formatMoney(b.unitPriceAmount, b.currency),
            })}
          </Text>
          <Text className="font-display text-[16px]">{formatMoney(b.totalAmount, b.currency)}</Text>
        </View>
        {!isTourist && b.guideAmount !== undefined ? (
          <View className="flex-row justify-between">
            <Text variant="muted">{t('booking.youEarn')}</Text>
            <Text className="font-sans-semibold text-[14px]">
              {formatMoney(b.guideAmount, b.currency)}
            </Text>
          </View>
        ) : null}
        {isTourist && b.paymentMethod ? (
          <Text variant="caption">{t('booking.card', { card: cardLabel(b.paymentMethod) })}</Text>
        ) : null}
        {b.lastPayment?.status === 'failed' ? (
          <Text variant="caption" className="text-destructive">
            {t('booking.lastFailed', {
              code: t(`paymentFailure.${b.lastPayment.failureCode ?? 'other'}`, {
                defaultValue: b.lastPayment.failureCode ?? '',
              }),
            })}
          </Text>
        ) : null}
      </View>

      {b.contact ? <ContactCard contact={b.contact} name={counterpart.firstName} /> : null}

      {/* Guide: respond to a request */}
      {!isTourist && b.status === 'pending' ? (
        <View className="gap-3">
          <SubmitButton
            label={t('booking.accept')}
            onPress={() => accept.mutate()}
            loading={accept.isPending}
          />
          <Button variant="outline" disabled={decline.isPending} onPress={() => decline.mutate()}>
            <Text>{t('booking.decline')}</Text>
          </Button>
          <Text variant="caption" className="text-center">
            {t('booking.acceptNote')}
          </Text>
        </View>
      ) : null}

      {/* Tourist: retry a failed charge */}
      {isTourist && b.status === 'payment_failed' ? (
        <View className="gap-3">
          <CardPicker
            cards={cards.data ?? []}
            value={payCardId ?? b.paymentMethod?.id ?? null}
            onChange={setPayCardId}
            label={t('booking.payWith')}
          />
          <SubmitButton
            label={t('booking.payNow', { price: formatMoney(b.totalAmount, b.currency) })}
            onPress={() => pay.mutate()}
            loading={pay.isPending}
          />
        </View>
      ) : null}

      <View className="gap-3">
        <SectionTitle title={isTourist ? t('booking.yourHost') : t('booking.yourGuest')} />
        {isTourist ? (
          <GuideBlock guide={b.guide} />
        ) : (
          <View className="gap-3">
            <View className="flex-row items-center gap-[14px] rounded-card bg-glass p-[14px] shadow-md shadow-ink/10">
              {b.tourist.avatar ? (
                <Photo
                  url={b.tourist.avatar.thumbnailUrl}
                  fallbackId={b.tourist.id}
                  className="h-[60px] w-[60px] rounded-button"
                />
              ) : (
                <InitialsAvatar name={counterpartName} size="md" />
              )}
              <View className="flex-1 gap-1">
                <Text className="font-display text-[18px]">{counterpartName}</Text>
                <Text variant="muted">
                  {[b.tourist.homeCountry?.name, b.tourist.languages.join(', ').toUpperCase()]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Rating rating={b.tourist.rating} />
              </View>
            </View>
            {b.tourist.reviews?.length ? (
              <>
                <Text variant="label">{t('booking.fromOtherHosts')}</Text>
                <ReviewList reviews={b.tourist.reviews} />
              </>
            ) : (
              <Text variant="muted">{t('booking.noGuestReviews')}</Text>
            )}
          </View>
        )}
      </View>

      {/* Reviews after the meeting */}
      {b.review && (b.status === 'completed' || b.review.mine || b.review.theirs) ? (
        <View className="gap-3">
          <SectionTitle title={t('booking.reviews')} />
          {b.review.canReview ? (
            <SubmitButton
              label={t('booking.writeReview', { name: counterpart.firstName })}
              onPress={() =>
                router.push({ pathname: '/review/[bookingId]', params: { bookingId: b.id } })
              }
            />
          ) : null}
          {b.review.canReview ? (
            <Text variant="caption">
              {t('booking.reviewDeadline', { date: formatDate(b.review.deadline) })}
            </Text>
          ) : null}
          {b.review.mine ? (
            <View className="gap-1 rounded-button bg-glass p-[14px] shadow-md shadow-ink/10">
              <Text variant="label">{t('booking.yourReview')}</Text>
              <Rating rating={{ average: b.review.mine.rating, count: 0 }} />
              {b.review.mine.comment ? (
                <Text className="text-[14px]">{b.review.mine.comment}</Text>
              ) : null}
              {!b.review.mine.publishedAt ? (
                <Text variant="caption">{t('booking.blindNote')}</Text>
              ) : null}
            </View>
          ) : null}
          {b.review.theirs ? (
            <View className="gap-1 rounded-button bg-glass p-[14px] shadow-md shadow-ink/10">
              <Text variant="label">
                {t('booking.theirReview', { name: counterpart.firstName })}
              </Text>
              <Rating rating={{ average: b.review.theirs.rating, count: 0 }} />
              {b.review.theirs.comment ? (
                <Text className="text-[14px]">{b.review.theirs.comment}</Text>
              ) : null}
            </View>
          ) : b.review.theirsWritten ? (
            <View className="flex-row items-center gap-2">
              <Icon as={Star} size={15} className="text-sage" />
              <Text variant="muted">
                {t('booking.theirsHidden', { name: counterpart.firstName })}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View className="gap-2">
        {canCancel ? (
          <Button variant="outline" disabled={cancel.isPending} onPress={askCancel}>
            <Text className="text-destructive">{t('booking.cancel')}</Text>
          </Button>
        ) : null}
        {isTourist && b.status === 'paid' ? (
          <Text variant="caption" className="text-center">
            {freeCancel
              ? t('booking.freeCancelUntil', {
                  date: `${formatDate(b.freeCancellationUntil, tz)} ${formatTime(b.freeCancellationUntil, tz)}`,
                })
              : t('booking.noFreeCancel')}
          </Text>
        ) : null}
        {b.status === 'completed' ? (
          <Button
            variant="ghost"
            disabled={noShow.isPending}
            onPress={async () => {
              if (
                await confirm(
                  t('booking.noShowTitle'),
                  t('booking.noShowBody'),
                  t('booking.noShowConfirm'),
                  t('common.cancel'),
                  true,
                )
              )
                noShow.mutate();
            }}
          >
            <Icon as={Flag} size={15} className="text-muted-foreground" />
            <Text className="text-muted-foreground">{t('booking.noShow')}</Text>
          </Button>
        ) : null}
      </View>
    </Screen>
  );
}

function Row({ icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <View className="flex-row items-start gap-2.5">
      <Icon as={icon} size={16} className="mt-0.5 text-sage" />
      <Text className="flex-1 text-[14px] leading-[20px]">{text}</Text>
    </View>
  );
}

/** One plain sentence about where the booking stands and what happens next. */
function statusLine(b: Booking, t: TFunction) {
  const tourist = b.myRole === 'tourist';
  switch (b.status) {
    case 'pending':
      return tourist
        ? t('booking.line.pendingTourist', { when: formatRelative(b.respondBy) })
        : t('booking.line.pendingGuide', { when: formatRelative(b.respondBy) });
    case 'payment_failed':
      return tourist
        ? t('booking.line.failedTourist', { when: formatRelative(b.payBy ?? b.respondBy) })
        : t('booking.line.failedGuide');
    case 'paid':
      return t('booking.line.paid');
    case 'completed':
      return t('booking.line.completed');
    case 'declined':
      return t('booking.line.declined');
    case 'expired':
      return t('booking.line.expired');
    case 'canceled':
      return t('booking.line.canceled', { by: t(`actor.${b.canceledBy ?? 'system'}`) });
    case 'no_show':
      return t('booking.line.noShow');
  }
}
