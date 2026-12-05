import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronDown, Compass, MapPin, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { locationsApi, qk, servicesApi } from '@/api/marketplace';
import { Chip } from '@/components/chip';
import { GlassSurface } from '@/components/glass';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Screen, SectionTitle } from '@/components/screen';
import { ServiceCardLarge, ServiceRow } from '@/components/service-cards';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { useAuthStore } from '@/store/auth-store';

type Sort = 'rating' | 'soonest' | 'price';

export default function ExploreScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const { city } = useCurrentCity();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('rating');

  const categories = useQuery({ queryKey: qk.categories, queryFn: locationsApi.categories });
  const searchQuery = {
    cityId: city?.id ?? '',
    categoryIds: categoryId ?? undefined,
    sort,
    limit: 50,
  };
  const services = useQuery({
    queryKey: qk.search(searchQuery),
    queryFn: () => servicesApi.search(searchQuery),
    enabled: !!city,
  });
  const guidesQuery = { cityId: city?.id ?? '', categoryId: categoryId ?? undefined, limit: 10 };
  const guides = useQuery({
    queryKey: qk.guides(guidesQuery),
    queryFn: () => servicesApi.guides(guidesQuery),
    enabled: !!city,
  });

  const themes = (categories.data ?? []).filter((c) => c.kind === 'theme');
  const list = services.data?.services ?? [];
  const top = list.slice(0, 5);

  return (
    <Screen
      withTabBar
      refreshing={services.isRefetching}
      onRefresh={() => {
        void services.refetch();
        void guides.refetch();
      }}
      contentClassName="px-0"
      header={
        <>
          <HeaderBar
            title={
              <Text className="text-[14px] text-primary-foreground/80">
                {t('explore.greeting', { name: user?.firstName ?? '' })}
              </Text>
            }
            right={
              <GlassIconButton
                icon={Sparkles}
                accessibilityLabel={t('assistant.open')}
                onPress={() => router.push('/assistant')}
              />
            }
          />
          <Text variant="h1" className="text-[28px] leading-[31px] text-primary-foreground">
            {city ? t('explore.title', { city: city.name }) : t('explore.titleNoCity')}
          </Text>
          <Pressable
            role="button"
            accessibilityLabel={t('explore.changeCity')}
            onPress={() => router.push('/city-picker')}
            className="mt-1 active:scale-[0.98]"
          >
            <GlassSurface
              interactive
              className="h-[52px] flex-row items-center gap-2.5 rounded-2xl px-4"
            >
              <Icon as={MapPin} size={18} className="text-primary-foreground" />
              <Text className="flex-1 text-[15px] text-primary-foreground">
                {city ? `${city.name}, ${city.country.name}` : t('explore.pickCity')}
              </Text>
              <Icon as={ChevronDown} size={18} className="text-primary-foreground" />
            </GlassSurface>
          </Pressable>
        </>
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2 px-5"
      >
        <Chip label={t('explore.all')} selected={!categoryId} onPress={() => setCategoryId(null)} />
        {themes.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={categoryId === c.id}
            onPress={() => setCategoryId(c.id)}
          />
        ))}
      </ScrollView>

      {services.isLoading || !city ? (
        <LoadingState />
      ) : services.error ? (
        <View className="px-5">
          <ErrorState error={services.error} onRetry={() => void services.refetch()} />
        </View>
      ) : list.length === 0 ? (
        <View className="px-5">
          <EmptyState
            icon={Compass}
            title={t('explore.emptyTitle')}
            body={t('explore.emptyBody')}
          />
        </View>
      ) : (
        <>
          <View className="gap-3">
            <View className="px-5">
              <SectionTitle title={t('explore.topRated')} />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-[14px] px-5"
            >
              {top.map((s) => (
                <ServiceCardLarge key={s.id} service={s} />
              ))}
            </ScrollView>
          </View>

          {guides.data?.guides.length ? (
            <View className="gap-3">
              <View className="px-5">
                <SectionTitle title={t('explore.hosts')} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2.5 px-5"
              >
                {guides.data.guides.map((g) => (
                  <Pressable
                    key={g.id}
                    role="link"
                    onPress={() => router.push({ pathname: '/guides/[id]', params: { id: g.id } })}
                    className="w-[150px] gap-2 rounded-button border border-border bg-card p-3 active:opacity-90"
                  >
                    {g.avatar ? (
                      <Photo
                        url={g.avatar.thumbnailUrl}
                        fallbackId={g.id}
                        className="h-12 w-12 rounded-[15px]"
                      />
                    ) : (
                      <InitialsAvatar
                        name={`${g.firstName} ${g.lastName}`}
                        className="h-12 w-12 rounded-[15px]"
                      />
                    )}
                    <Text numberOfLines={1} className="font-sans-semibold text-[15px]">
                      {g.firstName} {g.lastName}
                    </Text>
                    <Rating rating={g.rating} />
                    <Text variant="caption" numberOfLines={1}>
                      {t('explore.experiencesCount', { count: g.activeServicesCount })}
                      {g.languages.length ? ` · ${g.languages.join(', ').toUpperCase()}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View className="gap-3 px-5">
            <SectionTitle
              title={t('explore.allExperiences', { count: services.data?.total ?? list.length })}
            />
            <View className="flex-row gap-2">
              {(['rating', 'soonest', 'price'] as const).map((s) => (
                <Chip
                  key={s}
                  label={t(`explore.sort.${s}`)}
                  selected={sort === s}
                  onPress={() => setSort(s)}
                  className="h-9 px-3"
                />
              ))}
            </View>
            <View className="gap-2.5">
              {list.map((s) => (
                <ServiceRow key={s.id} service={s} />
              ))}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}
