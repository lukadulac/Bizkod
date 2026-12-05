import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { Building2, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toApiError } from '@/api/errors';
import { locationsApi, qk } from '@/api/marketplace';
import type { Country } from '@/api/marketplace-types';
import { FormMessage } from '@/components/form-message';
import { LocationPicker, type LatLng } from '@/components/location-picker';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';

const EUROPE: LatLng = { latitude: 44.8, longitude: 15 };

/** A Guide proposes a missing city; an Admin approves it before Services there can be published. */
export default function ProposeCityScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const countries = useQuery({ queryKey: qk.countries, queryFn: locationsApi.countries });
  const [country, setCountry] = useState<Country | null>(null);
  const [countryQuery, setCountryQuery] = useState('');
  const [name, setName] = useState('');
  const [point, setPoint] = useState<LatLng>(EUROPE);
  const [error, setError] = useState<string | null>(null);

  const propose = useMutation({
    mutationFn: locationsApi.proposeCity,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['cities'] });
      router.back();
    },
    onError: (err) => {
      const e = toApiError(err);
      setError(e.code === 'CITY_EXISTS' ? t('proposeCity.exists') : errorMessage(e));
    },
  });

  const q = countryQuery.trim().toLowerCase();
  const matches = q
    ? (countries.data ?? []).filter((c) => c.name.toLowerCase().includes(q)).slice(0, 6)
    : [];

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ presentation: 'modal' }} />
      <View className="flex-row items-center justify-between px-5 pb-3 pt-5">
        <Text variant="h3">{t('proposeCity.title')}</Text>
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
        <Text variant="muted">{t('proposeCity.subtitle')}</Text>
        <View className="gap-2">
          <Label>{t('proposeCity.country')}</Label>
          {country ? (
            <View className="flex-row items-center justify-between rounded-field border border-input bg-card px-[14px] py-3">
              <Text className="text-[15px]">{country.name}</Text>
              <Text className="font-sans-semibold text-[14px]" onPress={() => setCountry(null)}>
                {t('common.change')}
              </Text>
            </View>
          ) : (
            <>
              <View className="relative justify-center">
                <View pointerEvents="none" className="absolute left-[14px] z-10">
                  <Icon as={Search} size={18} className="text-sage" />
                </View>
                <Input
                  value={countryQuery}
                  onChangeText={setCountryQuery}
                  placeholder={t('profileEdit.searchCountry')}
                  className="pl-11"
                />
              </View>
              {matches.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setCountry(c);
                    setCountryQuery('');
                  }}
                  className="rounded-tile bg-card px-[14px] py-3 active:bg-muted"
                >
                  <Text className="text-[15px]">{c.name}</Text>
                </Pressable>
              ))}
            </>
          )}
        </View>
        <TextField
          label={t('proposeCity.name')}
          icon={Building2}
          value={name}
          onChangeText={setName}
          maxLength={100}
        />
        <Label>{t('proposeCity.location')}</Label>
        <LocationPicker value={point} onChange={setPoint} center={EUROPE} />
        <FormMessage message={error} />
        <SubmitButton
          label={t('proposeCity.submit')}
          loading={propose.isPending}
          onPress={() => {
            if (!country || !name.trim()) {
              setError(t('proposeCity.missing'));
              return;
            }
            setError(null);
            propose.mutate({ countryCode: country.code, name: name.trim(), ...point });
          }}
        />
        <Text variant="caption">{t('proposeCity.note')}</Text>
      </ScrollView>
    </View>
  );
}
