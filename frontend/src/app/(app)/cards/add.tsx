import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { CalendarDays, CreditCard, Lock, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toApiError } from '@/api/errors';
import { cardsApi, qk } from '@/api/marketplace';
import { FormMessage } from '@/components/form-message';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';

const TEST_CARDS = [
  { number: '4242 4242 4242 4242', key: 'success' },
  { number: '4000 0000 0000 9995', key: 'insufficient' },
  { number: '4000 0000 0000 0002', key: 'declined' },
] as const;

/** Add a card (demo provider, ADR 0005). Only brand, last 4 and expiry are stored. */
export default function AddCardScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: cardsApi.add,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: qk.cards });
      router.back();
    },
    onError: (err) => {
      const e = toApiError(err);
      setErrors({
        number: e.fields.number,
        expiry: e.fields.expMonth ?? e.fields.expYear,
        cvc: e.fields.cvc,
      });
      setFormError(errorMessage(e));
    },
  });

  function submit() {
    const match = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(expiry.trim());
    const month = match ? Number(match[1]) : NaN;
    const yearRaw = match ? Number(match[2]) : NaN;
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;
    const next = {
      number: number.replace(/\s/g, '').length >= 12 ? undefined : t('cards.invalidNumber'),
      expiry: month >= 1 && month <= 12 ? undefined : t('cards.invalidExpiry'),
      cvc: /^\d{3,4}$/.test(cvc) ? undefined : t('cards.invalidCvc'),
    };
    setErrors(next);
    setFormError(null);
    if (next.number || next.expiry || next.cvc) return;
    add.mutate({ number: number.trim(), expMonth: month, expYear: year, cvc });
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ presentation: 'modal' }} />
      <View className="flex-row items-center justify-between px-5 pb-3 pt-5">
        <Text variant="h3">{t('cards.addTitle')}</Text>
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
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 px-5"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <TextField
          label={t('cards.number')}
          icon={CreditCard}
          value={number}
          onChangeText={setNumber}
          error={errors.number}
          keyboardType="number-pad"
          placeholder="4242 4242 4242 4242"
          autoComplete="cc-number"
        />
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <TextField
              label={t('cards.expiry')}
              icon={CalendarDays}
              value={expiry}
              onChangeText={setExpiry}
              error={errors.expiry}
              placeholder="MM/YY"
              keyboardType="numbers-and-punctuation"
              autoComplete="cc-exp"
            />
          </View>
          <View className="flex-1">
            <TextField
              label={t('cards.cvc')}
              icon={Lock}
              value={cvc}
              onChangeText={setCvc}
              error={errors.cvc}
              placeholder="123"
              keyboardType="number-pad"
              autoComplete="cc-csc"
            />
          </View>
        </View>
        <FormMessage message={formError} />
        <SubmitButton label={t('cards.save')} onPress={submit} loading={add.isPending} />
        <View className="gap-2 rounded-button border border-border bg-card p-[14px]">
          <Text variant="label">{t('cards.testCards')}</Text>
          {TEST_CARDS.map((c) => (
            <Pressable
              key={c.key}
              onPress={() => {
                setNumber(c.number);
                setExpiry('12/30');
                setCvc('123');
              }}
              className="flex-row justify-between py-1"
            >
              <Text className="font-sans-medium text-[13px]">{c.number}</Text>
              <Text variant="caption">{t(`cards.test.${c.key}`)}</Text>
            </Pressable>
          ))}
          <Text variant="caption">{t('cards.privacy')}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
