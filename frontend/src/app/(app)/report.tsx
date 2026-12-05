import { useMutation } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Ban, HelpCircle, ShieldAlert, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toApiError } from '@/api/errors';
import { reportsApi } from '@/api/marketplace';
import type { CreateReportInput } from '@/api/marketplace-types';
import { ChoiceCard } from '@/components/choice-card';
import { FormMessage } from '@/components/form-message';
import { SubmitButton } from '@/components/submit-button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';

const REASONS = [
  { value: 'safety', icon: ShieldAlert },
  { value: 'fraud', icon: Ban },
  { value: 'inappropriate_content', icon: AlertTriangle },
  { value: 'other', icon: HelpCircle },
] as const;

/** Report a user, Service, review or booking to the Admin (POST /reports). */
export default function ReportScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const errorMessage = useErrorMessage();
  const params = useLocalSearchParams<{
    userId?: string;
    serviceId?: string;
    reviewId?: string;
    bookingId?: string;
  }>();
  const [reason, setReason] = useState<(typeof REASONS)[number]['value'] | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const target = params.userId
    ? { targetUserId: params.userId }
    : params.serviceId
      ? { targetServiceId: params.serviceId }
      : params.reviewId
        ? { targetReviewId: params.reviewId }
        : params.bookingId
          ? { targetBookingId: params.bookingId }
          : null;

  const send = useMutation({
    mutationFn: (input: CreateReportInput) => reportsApi.create(input),
    onSuccess: () => setDone(true),
    onError: (err) => setError(errorMessage(toApiError(err))),
  });

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ presentation: 'modal' }} />
      <View className="flex-row items-center justify-between px-5 pb-3 pt-5">
        <Text variant="h3">{t('report.title')}</Text>
        <Pressable
          role="button"
          accessibilityLabel={t('common.close')}
          onPress={() => router.back()}
          className="h-11 w-11 items-center justify-center rounded-icon bg-muted"
        >
          <Icon as={X} size={20} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerClassName="gap-4 px-5"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {done ? (
          <>
            <FormMessage tone="success" message={t('report.sent')} />
            <SubmitButton label={t('common.done')} onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Text variant="muted">{t('report.subtitle')}</Text>
            <View className="gap-2.5">
              {[REASONS.slice(0, 2), REASONS.slice(2)].map((row, i) => (
                <View key={i} role="radiogroup" className="flex-row gap-2.5">
                  {row.map((r) => (
                    <ChoiceCard
                      key={r.value}
                      icon={r.icon}
                      title={t(`report.reasons.${r.value}`)}
                      selected={reason === r.value}
                      onPress={() => setReason(r.value)}
                    />
                  ))}
                </View>
              ))}
            </View>
            <View className="gap-2">
              <Label>{t('report.details')}</Label>
              <Input
                value={details}
                onChangeText={setDetails}
                multiline
                maxLength={2000}
                className="h-28 py-3"
                textAlignVertical="top"
                placeholder={t('report.detailsPlaceholder')}
              />
            </View>
            <FormMessage message={error} />
            <SubmitButton
              label={t('report.submit')}
              loading={send.isPending}
              onPress={() => {
                if (!reason || !target) {
                  setError(t('report.pickReason'));
                  return;
                }
                setError(null);
                send.mutate({
                  reason,
                  details: details.trim() || undefined,
                  ...target,
                } as CreateReportInput);
              }}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}
