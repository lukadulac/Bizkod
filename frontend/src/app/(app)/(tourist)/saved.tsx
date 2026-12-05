import { router } from 'expo-router';
import { Heart, HeartOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/screen';
import { ServiceRow } from '@/components/service-cards';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useFavorites } from '@/hooks/use-favorites';

export default function SavedScreen() {
  const { t } = useTranslation();
  const favorites = useFavorites();
  const { query } = favorites;

  return (
    <Screen
      withTabBar
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <>
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('saved.title')}
          </Text>
          <Text className="text-primary-foreground/85">{t('saved.subtitle')}</Text>
        </>
      }
    >
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : favorites.favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={t('saved.emptyTitle')}
          body={t('saved.emptyBody')}
          action={
            <Button variant="outline" onPress={() => router.navigate('/map')}>
              <Text>{t('saved.browse')}</Text>
            </Button>
          }
        />
      ) : (
        <View className="gap-2.5">
          {favorites.favorites.map((f) =>
            f.available ? (
              <ServiceRow key={f.service.id} service={f.service} />
            ) : (
              <View
                key={f.service.id}
                className="flex-row items-center gap-3 rounded-button border border-dashed border-control bg-glass-wash p-3"
              >
                <View className="h-[60px] w-[60px] items-center justify-center rounded-[14px] bg-muted">
                  <Icon as={HeartOff} size={20} className="text-muted-foreground" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="font-sans-semibold text-[15px] text-muted-foreground">
                    {f.service.title}
                  </Text>
                  <Text variant="caption">{t('saved.unavailable')}</Text>
                </View>
                <Button variant="ghost" size="sm" onPress={() => favorites.toggle(f.service.id)}>
                  <Text>{t('common.remove')}</Text>
                </Button>
              </View>
            ),
          )}
        </View>
      )}
    </Screen>
  );
}
