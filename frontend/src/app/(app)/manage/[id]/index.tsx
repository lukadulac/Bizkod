import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CalendarClock,
  Check,
  ChevronLeft,
  CircleAlert,
  Eye,
  Pause,
  Pencil,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { cardsApi, profilesApi, qk, servicesApi } from '@/api/marketplace';
import type { ServiceDetail } from '@/api/marketplace-types';
import { CardPicker, defaultCardId } from '@/components/card-picker';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { ListGroup, ListRow } from '@/components/list-group';
import { Photo } from '@/components/photo';
import { Screen, SectionTitle } from '@/components/screen';
import { ServiceStatusBadge } from '@/components/service-status';
import { ErrorState, LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { confirm } from '@/lib/confirm';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const PLAN_PRICE = 999; // €9.99 per month (subscription_plans seed); the API copies it onto each subscription.

/** The Guide's control panel for one Service: publish (subscription), pause/resume, slots, edit. */
export default function ManageServiceScreen() {
  const { t } = useTranslation();
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const service = useQuery({ queryKey: qk.service(id), queryFn: () => servicesApi.get(id) });
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });
  const cards = useQuery({ queryKey: qk.cards, queryFn: cardsApi.list });
  const slots = useQuery({
    queryKey: qk.slots(id, 'manage'),
    queryFn: () => servicesApi.managedSlots(id),
  });
  const [cardChoice, setCardId] = useState<string | null>(null);
  const cardId = cardChoice ?? defaultCardId(cards.data);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(
    created ? { text: t('manage.created'), tone: 'success' } : null,
  );

  const done = async (next: ServiceDetail, text: string) => {
    client.setQueryData(qk.service(id), next);
    await client.invalidateQueries({ queryKey: ['services'] });
    setMessage({ text, tone: 'success' });
  };
  const onError = (err: unknown) => {
    const e = toApiError(err);
    if (e.code === 'PROFILE_INCOMPLETE') {
      const missing = ((toDetails(err)?.missing as string[] | undefined) ?? [])
        .map((m) => t(`manage.missing.${m}` as 'manage.missing.phone'))
        .join(', ');
      setMessage({ text: t('manage.incomplete', { missing }), tone: 'error' });
    } else if (e.code === 'PAYMENT_FAILED') {
      const code = (toDetails(err)?.failureCode as string | undefined) ?? 'other';
      setMessage({
        text: t('manage.paymentFailed', {
          reason: t(`paymentFailure.${code}`, { defaultValue: code }),
        }),
        tone: 'error',
      });
    } else {
      setMessage({ text: errorMessage(e), tone: 'error' });
    }
  };

  const publish = useMutation({
    mutationFn: () => servicesApi.publish(id, { paymentMethodId: cardId ?? '' }),
    onSuccess: (s) => done(s, t('manage.published')),
    onError,
  });
  const pause = useMutation({
    mutationFn: () => servicesApi.pause(id),
    onSuccess: (s) => done(s, t('manage.paused')),
    onError,
  });
  const resume = useMutation({
    mutationFn: () => servicesApi.resume(id),
    onSuccess: (s) => done(s, t('manage.resumed')),
    onError,
  });
  const payNow = useMutation({
    mutationFn: (subscriptionId: string) =>
      servicesApi.paySubscription(subscriptionId, cardId ? { paymentMethodId: cardId } : {}),
    onSuccess: (s) => done(s, t('manage.subscriptionPaid')),
    onError,
  });
  const changeCard = useMutation({
    mutationFn: (subscriptionId: string) =>
      servicesApi.changeSubscriptionCard(subscriptionId, { paymentMethodId: cardId ?? '' }),
    onSuccess: (s) => done(s, t('manage.cardChanged')),
    onError,
  });

  if (service.isLoading) return <LoadingState />;
  if (!service.data)
    return <ErrorState error={service.error} onRetry={() => void service.refetch()} />;
  const s = service.data;
  const sub = s.subscription;
  const canPublish = s.status === 'draft' || s.status === 'archived';
  const upcoming = slots.data ?? [];
  const booked = upcoming.filter((x) => x.booking);
  const checklist = [
    { ok: s.photos.length > 0, label: t('manage.check.photo') },
    {
      ok: profile.data?.contactComplete !== false,
      label: t('manage.check.contact'),
      action: () => router.push('/profile/edit'),
    },
    { ok: s.city.status === 'approved', label: t('manage.check.city', { city: s.city.name }) },
  ];

  return (
    <Screen
      onRefresh={() => {
        void service.refetch();
        void slots.refetch();
      }}
      refreshing={service.isRefetching}
      header={
        <>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/host'))}
              />
            }
          />
          <View className="flex-row">
            <ServiceStatusBadge status={s.status} />
          </View>
          <Text variant="h2" className="text-[24px] leading-[28px] text-primary-foreground">
            {s.title}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">
            {formatMoney(s.priceAmount, s.currency)} · {s.city.name}
          </Text>
        </>
      }
    >
      <FormMessage message={message?.text} tone={message?.tone} />

      <View className="flex-row gap-2.5">
        <Button
          variant="outline"
          className="flex-1"
          onPress={() => router.push({ pathname: '/services/[id]', params: { id: s.id } })}
        >
          <Icon as={Eye} size={16} />
          <Text>{t('manage.preview')}</Text>
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          onPress={() => router.push({ pathname: '/manage/[id]/edit', params: { id: s.id } })}
        >
          <Icon as={Pencil} size={16} />
          <Text>{t('manage.edit')}</Text>
        </Button>
      </View>

      {canPublish ? (
        <View className="gap-3 rounded-card bg-glass p-4 shadow-md shadow-ink/10">
          <Text variant="h3">
            {s.status === 'archived' ? t('manage.reactivateTitle') : t('manage.publishTitle')}
          </Text>
          <Text variant="muted">{t('manage.publishBody', { price: formatMoney(PLAN_PRICE) })}</Text>
          <View className="gap-2">
            {checklist.map((c) => (
              <View key={c.label} className="flex-row items-center gap-2.5">
                <View
                  className={cn(
                    'h-5 w-5 items-center justify-center rounded-[7px]',
                    c.ok ? 'bg-primary' : 'bg-destructive/15',
                  )}
                >
                  <Icon
                    as={c.ok ? Check : X}
                    size={12}
                    strokeWidth={3}
                    className={c.ok ? 'text-primary-foreground' : 'text-destructive'}
                  />
                </View>
                <Text
                  className={cn('flex-1 text-[14px]', !c.ok && 'text-destructive')}
                  onPress={!c.ok ? c.action : undefined}
                >
                  {c.label}
                </Text>
              </View>
            ))}
          </View>
          <CardPicker
            cards={cards.data ?? []}
            value={cardId}
            onChange={setCardId}
            label={t('manage.payWith')}
          />
          <SubmitButton
            label={t('manage.publish', { price: formatMoney(PLAN_PRICE) })}
            loading={publish.isPending}
            onPress={() => {
              if (!cardId) {
                setMessage({ text: t('reserve.needCard'), tone: 'error' });
                return;
              }
              setMessage(null);
              publish.mutate();
            }}
          />
        </View>
      ) : null}

      {sub && !canPublish ? (
        <View className="gap-3 rounded-card bg-glass p-4 shadow-md shadow-ink/10">
          <View className="flex-row items-center justify-between">
            <Text variant="h3">{t('manage.subscription')}</Text>
            <Text className="font-display text-[16px]">
              {t('manage.perMonth', { price: formatMoney(sub.priceAmount, sub.currency) })}
            </Text>
          </View>
          {sub.status === 'past_due' ? (
            <View className="flex-row gap-2.5 rounded-button bg-destructive/10 p-3">
              <Icon as={CircleAlert} size={18} className="text-destructive" />
              <Text className="flex-1 text-[13px] leading-[19px] text-destructive">
                {t('manage.pastDue')}
              </Text>
            </View>
          ) : null}
          <Text variant="muted">
            {sub.cancelAtPeriodEnd
              ? t('manage.endsOn', { date: formatDate(sub.currentPeriodEnd) })
              : sub.nextChargeAt
                ? t('manage.renewsOn', { date: formatDate(sub.nextChargeAt) })
                : t('manage.periodEnds', { date: formatDate(sub.currentPeriodEnd) })}
          </Text>
          {sub.status === 'active' || sub.status === 'past_due' ? (
            <>
              <CardPicker
                cards={cards.data ?? []}
                value={cardId}
                onChange={setCardId}
                label={t('manage.renewalCard')}
              />
              {sub.status === 'past_due' ? (
                <SubmitButton
                  label={t('manage.payNow', { price: formatMoney(sub.priceAmount, sub.currency) })}
                  loading={payNow.isPending}
                  onPress={() => payNow.mutate(sub.id)}
                />
              ) : cardId && cardId !== sub.paymentMethodId ? (
                <Button
                  variant="secondary"
                  disabled={changeCard.isPending}
                  onPress={() => changeCard.mutate(sub.id)}
                >
                  <Text>{t('manage.useThisCard')}</Text>
                </Button>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}

      {s.status === 'active' ? (
        <Button
          variant="outline"
          disabled={pause.isPending}
          onPress={async () => {
            if (
              await confirm(
                t('manage.pauseTitle'),
                t('manage.pauseBody'),
                t('manage.pause'),
                t('common.cancel'),
              )
            )
              pause.mutate();
          }}
        >
          <Icon as={Pause} size={16} />
          <Text>{t('manage.pause')}</Text>
        </Button>
      ) : null}
      {s.status === 'paused' ? (
        <SubmitButton
          label={t('manage.resume')}
          loading={resume.isPending}
          onPress={() => resume.mutate()}
        />
      ) : null}

      <View className="gap-3">
        <SectionTitle title={t('manage.slotsTitle')} />
        <ListGroup>
          <ListRow
            icon={CalendarClock}
            label={t('manage.slots', { count: upcoming.length })}
            description={t('manage.slotsBooked', { count: booked.length })}
            onPress={() => router.push({ pathname: '/manage/[id]/slots', params: { id: s.id } })}
          />
        </ListGroup>
        {s.status === 'paused' ? <Text variant="caption">{t('manage.pausedNote')}</Text> : null}
      </View>

      <View className="flex-row items-center gap-3 rounded-card bg-glass p-2.5 shadow-md shadow-ink/10">
        <Photo
          url={s.coverPhoto?.thumbnailUrl}
          fallbackId={s.id}
          className="h-14 w-14 rounded-[14px]"
        />
        <View className="flex-1">
          <Text className="font-sans-semibold text-[14px]">
            {t('manage.photos', { count: s.photos.length })}
          </Text>
          <Text variant="caption">
            {s.publishedAt
              ? t('manage.publishedOn', { date: formatDate(s.publishedAt) })
              : t('manage.neverPublished')}
          </Text>
        </View>
      </View>
      {s.status !== 'active' && s.status !== 'paused' && s.status !== 'draft' ? null : (
        <Text variant="caption" className="text-center">
          {s.status === 'draft' ? t('manage.draftNote') : t('manage.activeNote')}
        </Text>
      )}
    </Screen>
  );
}

function toDetails(err: unknown): Record<string, unknown> | undefined {
  const details = (err as { response?: { data?: { error?: { details?: unknown } } } }).response
    ?.data?.error?.details;
  return details && typeof details === 'object' ? (details as Record<string, unknown>) : undefined;
}
