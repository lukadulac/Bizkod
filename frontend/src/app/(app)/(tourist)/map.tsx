import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MapPin, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { qk, servicesApi } from '@/api/marketplace';
import { GlassSurface } from '@/components/glass';
import { ServicesMap } from '@/components/services-map';
import { ServiceRow } from '@/components/service-cards';
import { TAB_BAR_SPACE } from '@/components/tab-bar';
import { LoadingState } from '@/components/states';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { THEME } from '@/lib/theme';

export default function MapScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { city } = useCurrentCity();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const q = { cityId: city?.id ?? '', limit: 100 };
  const services = useQuery({
    queryKey: qk.search(q),
    queryFn: () => servicesApi.search(q),
    enabled: !!city,
  });
  const list = services.data?.services ?? [];
  const selected = list.find((s) => s.id === selectedId) ?? list[0];

  if (!city) return <LoadingState />;

  return (
    <View className="flex-1 bg-background">
      <ServicesMap
        city={city}
        services={list}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
      />
      <View
        className="absolute left-4 right-4 flex-row items-center gap-2"
        style={{ top: insets.top + 8 }}
      >
        <Pressable
          role="button"
          onPress={() => router.push('/city-picker')}
          className="flex-1 active:scale-[0.98]"
        >
          <GlassSurface
            interactive
            tint={THEME.primary}
            fallbackClassName="border-white/30 bg-primary/85"
            className="h-12 flex-row items-center gap-2 rounded-2xl px-4"
          >
            <Icon as={MapPin} size={18} className="text-primary-foreground" />
            <Text className="flex-1 font-sans-semibold text-[15px] text-primary-foreground">
              {city.name}
            </Text>
            <Text className="text-[13px] text-primary-foreground/80">
              {t('map.count', { count: list.length })}
            </Text>
          </GlassSurface>
        </Pressable>
      </View>
      <View
        pointerEvents="box-none"
        className="absolute left-0 right-0 gap-2.5"
        style={{
          bottom:
            Platform.OS === 'web'
              ? TAB_BAR_SPACE - 30
              : Platform.OS === 'ios'
                ? insets.bottom + 64
                : 12,
        }}
      >
        {/* The way into the AI trip assistant (design: "Ask AI" pill on the map). */}
        <Pressable
          role="button"
          onPress={() => router.push('/assistant')}
          className="mr-4 self-end active:scale-95"
        >
          <GlassSurface
            interactive
            tint={THEME.primary}
            fallbackClassName="border-white/25 bg-primary/80"
            className="h-11 flex-row items-center gap-2 rounded-icon px-4"
          >
            <Icon as={Sparkles} size={16} className="text-primary-foreground" />
            <Text className="font-sans-semibold text-[14px] text-primary-foreground">
              {t('assistant.open')}
            </Text>
          </GlassSurface>
        </Pressable>
        {services.isLoading ? null : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2.5 px-4"
          >
            {list.map((s) => (
              <View
                key={s.id}
                style={{ width: 320 }}
                className={s.id === selected?.id ? 'opacity-100' : 'opacity-90'}
              >
                <ServiceRow
                  service={s}
                  onPress={() =>
                    s.id === selected?.id
                      ? router.push({ pathname: '/services/[id]', params: { id: s.id } })
                      : setSelectedId(s.id)
                  }
                />
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
}
