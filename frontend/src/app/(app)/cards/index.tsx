import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronLeft, CreditCard } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { cardsApi, qk } from '@/api/marketplace';
import { cardLabel } from '@/components/card-picker';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { IconTile } from '@/components/icon-tile';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { confirm } from '@/lib/confirm';

export default function CardsScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const cards = useQuery({ queryKey: qk.cards, queryFn: cardsApi.list });
  const [error, setError] = useState<string | null>(null);
  const onError = (err: unknown) => setError(errorMessage(toApiError(err)));
  const setDefault = useMutation({
    mutationFn: cardsApi.setDefault,
    onSuccess: (list) => client.setQueryData(qk.cards, list),
    onError,
  });
  const remove = useMutation({
    mutationFn: cardsApi.remove,
    onSuccess: () => client.invalidateQueries({ queryKey: qk.cards }),
    onError,
  });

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
            {t('cards.title')}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">{t('cards.subtitle')}</Text>
        </>
      }
    >
      <FormMessage message={error} />
      {cards.isLoading ? (
        <LoadingState />
      ) : cards.error ? (
        <ErrorState error={cards.error} onRetry={() => void cards.refetch()} />
      ) : cards.data?.length === 0 ? (
        <EmptyState icon={CreditCard} title={t('cards.emptyTitle')} body={t('cards.emptyBody')} />
      ) : (
        <View className="gap-2.5">
          {cards.data?.map((c) => (
            <View
              key={c.id}
              className="gap-3 rounded-card bg-glass p-[14px] shadow-md shadow-ink/10"
            >
              <View className="flex-row items-center gap-3">
                <IconTile icon={CreditCard} />
                <View className="flex-1">
                  <Text className="font-sans-semibold text-[15px]">{cardLabel(c)}</Text>
                  <Text variant="caption">
                    {t('cards.expires', {
                      date: `${String(c.expMonth).padStart(2, '0')}/${String(c.expYear).slice(-2)}`,
                    })}
                  </Text>
                </View>
                {c.isDefault ? (
                  <Badge variant="positive">
                    <Text>{t('cards.default')}</Text>
                  </Badge>
                ) : null}
              </View>
              <View className="flex-row gap-2">
                {!c.isDefault ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onPress={() => setDefault.mutate(c.id)}
                  >
                    <Text>{t('cards.makeDefault')}</Text>
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  className="flex-1"
                  onPress={async () => {
                    setError(null);
                    if (
                      await confirm(
                        t('cards.removeTitle'),
                        cardLabel(c),
                        t('common.remove'),
                        t('common.cancel'),
                        true,
                      )
                    )
                      remove.mutate(c.id);
                  }}
                >
                  <Text className="text-destructive">{t('common.remove')}</Text>
                </Button>
              </View>
            </View>
          ))}
        </View>
      )}
      <SubmitButton label={t('cards.add')} onPress={() => router.push('/cards/add')} />
      <Text variant="caption" className="text-center">
        {t('cards.privacy')}
      </Text>
    </Screen>
  );
}
