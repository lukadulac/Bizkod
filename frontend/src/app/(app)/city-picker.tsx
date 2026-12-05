import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { Check, MapPin, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { locationsApi, qk } from '@/api/marketplace';
import { ErrorState, LoadingState } from '@/components/states';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useCityStore } from '@/store/city-store';

/** Modal list of approved cities for the Tourist's explore context. */
export default function CityPicker() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const current = useCityStore((s) => s.city);
  const setCity = useCityStore((s) => s.setCity);
  const cities = useQuery({ queryKey: qk.cities(), queryFn: () => locationsApi.cities() });
  const q = query.trim().toLowerCase();
  const list = (cities.data ?? []).filter(
    (c) =>
      c.status === 'approved' &&
      (!q || c.name.toLowerCase().includes(q) || c.country.name.toLowerCase().includes(q)),
  );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top ? 12 : 20 }}>
      <Stack.Screen options={{ presentation: 'modal' }} />
      <View className="flex-row items-center justify-between px-5 pb-3">
        <Text variant="h3">{t('cityPicker.title')}</Text>
        <Pressable
          role="button"
          accessibilityLabel={t('common.close')}
          onPress={() => router.back()}
          className="h-11 w-11 items-center justify-center rounded-icon bg-muted"
        >
          <Icon as={X} size={20} />
        </Pressable>
      </View>
      <View className="relative justify-center px-5 pb-3">
        <View pointerEvents="none" className="absolute left-[34px] z-10 pb-3">
          <Icon as={Search} size={18} className="text-sage" />
        </View>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder={t('cityPicker.search')}
          className="pl-11"
          autoFocus
        />
      </View>
      {cities.isLoading ? (
        <LoadingState />
      ) : cities.error ? (
        <View className="px-5">
          <ErrorState error={cities.error} onRetry={() => void cities.refetch()} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: insets.bottom + 24,
            gap: 8,
          }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const active = item.id === current?.id;
            return (
              <Pressable
                role="radio"
                aria-checked={active}
                onPress={() => {
                  setCity(item);
                  router.back();
                }}
                className="min-h-[60px] flex-row items-center gap-3 rounded-button border border-border bg-card px-[14px] active:bg-muted"
              >
                <View className="h-[38px] w-[38px] items-center justify-center rounded-tile bg-secondary">
                  <Icon as={MapPin} size={18} />
                </View>
                <View className="flex-1">
                  <Text className="font-sans-semibold text-[15px]">{item.name}</Text>
                  <Text variant="caption">{item.country.name}</Text>
                </View>
                {active ? <Icon as={Check} size={18} /> : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}
