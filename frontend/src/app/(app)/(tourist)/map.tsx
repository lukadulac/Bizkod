import { useQueries, useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import {
  ChevronDown,
  LocateFixed,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { locationsApi, profilesApi, qk, servicesApi } from '@/api/marketplace';
import type { City, SearchServicesQuery, ServiceSearchResult } from '@/api/marketplace-types';
import { Frost } from '@/components/frost';
import { GlassSurface } from '@/components/glass';
import {
  CategoryPill,
  MapSearchPanel,
  type CountryGroup,
  type PickedPlace,
} from '@/components/map-search-panel';
import { ServiceSheet } from '@/components/service-sheet';
import { ServicesMap } from '@/components/services-map';
import type { CityPin, MapMode, ServicesMapHandle } from '@/components/services-map.types';
import { LoadingState } from '@/components/states';
import { FLOATING_BAR_SPACE } from '@/components/floating-tab-bar';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { useUserLocation } from '@/hooks/use-user-location';
import { favoritesFirst } from '@/lib/category-icons';
import {
  CITY_LEVEL_DELTA,
  CITY_ZOOM_DELTA,
  USER_ZOOM_DELTA,
  clusterByGrid,
  distanceKm,
  formatDistance,
  nearestTo,
  regionAround,
  regionContains,
  regionFitting,
  zoomRegion,
  type Cluster,
  type MapRegion,
} from '@/lib/map-geo';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useCityStore } from '@/store/city-store';
import { useTabBarStore } from '@/store/tab-bar-store';

/** Grid cells across the screen for clustering: City pills are wide, Service pins narrower. */
const CITY_CELLS = 3;
const SERVICE_CELLS = 5;
/** Above this many Cities in view, the map stops loading their Services (and counts). */
const MAX_CITIES_LOADED = 12;
/** Services sit around their City's centre; load Cities this far (degrees) outside the view too. */
const CITY_REACH = 0.4;
/** Within this distance of a City, the search bar names it. */
const FOCUS_CITY_KM = 40;
const IS_WEB = Platform.OS === 'web';

function groupByCountry(cities: City[]): CountryGroup[] {
  const groups = new Map<string, CountryGroup>();
  for (const city of cities) {
    const group = groups.get(city.country.id);
    if (group) group.cities.push(city);
    else groups.set(city.country.id, { country: city.country, cities: [city] });
  }
  return [...groups.values()].sort((a, b) => a.country.name.localeCompare(b.country.name));
}

export default function MapScreen() {
  const { city: currentCity, cities } = useCurrentCity();
  const location = useUserLocation();
  if (!cities.data) return <LoadingState />;
  return (
    <MapExplorer
      cities={cities.data.filter((c) => c.status === 'approved')}
      currentCity={currentCity}
      location={location}
    />
  );
}

function MapExplorer({
  cities: approved,
  currentCity,
  location,
}: {
  cities: City[];
  currentCity: City | null;
  location: ReturnType<typeof useUserLocation>;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const setCity = useCityStore((s) => s.setCity);
  const categories = useQuery({ queryKey: qk.categories, queryFn: locationsApi.categories });

  const mapRef = useRef<ServicesMapHandle>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  // The "Categories" button opens the search panel with the category picker expanded.
  const [categoriesFirst, setCategoriesFirst] = useState(false);
  const toggleCategory = (id: string) =>
    setCategoryIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Fixed when the map mounts: on the user if already located, else every City (the web
  // placeholder starts on the current City so its list has something to show).
  const [startRegion] = useState<MapRegion>(() =>
    location.coords && !IS_WEB
      ? regionAround(location.coords, USER_ZOOM_DELTA)
      : IS_WEB && currentCity
        ? regionAround(currentCity, CITY_ZOOM_DELTA)
        : (regionFitting(approved) ?? regionAround({ latitude: 40, longitude: 10 }, 40)),
  );
  const startedOnUser = useRef(!!location.coords && !IS_WEB);
  const [region, setRegion] = useState<MapRegion>(startRegion);

  const countries = groupByCountry(approved);
  // The user's favorite categories come first in the chips and the search panel.
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });
  const favoriteIds = (profile.data?.favoriteCategories ?? []).map((c) => c.id);
  const allCategories = favoritesFirst(categories.data ?? [], favoriteIds);
  const view = region;
  const mode: MapMode = view.latitudeDelta >= CITY_LEVEL_DELTA ? 'cities' : 'services';

  /** Moves the camera. The web placeholder has no camera, so it follows the region directly. */
  const go = (target: MapRegion) => {
    mapRef.current?.animateTo(target);
    if (IS_WEB) setRegion(target);
  };

  // Glide to the user once their position arrives (unless the map already started there).
  const coords = location.coords;
  useEffect(() => {
    if (!coords || startedOnUser.current || IS_WEB) return;
    startedOnUser.current = true;
    mapRef.current?.animateTo(regionAround(coords, USER_ZOOM_DELTA), 900);
  }, [coords]);

  // Services: loaded per City (the search API is per City) for the Cities in and around the view.
  const reach = {
    ...view,
    latitudeDelta: view.latitudeDelta + CITY_REACH * 2,
    longitudeDelta: view.longitudeDelta + CITY_REACH * 2,
  };
  const near = approved.filter((c) => regionContains(reach, c));
  const loaded = near.length <= MAX_CITIES_LOADED ? near : [];
  const results = useQueries({
    queries: loaded.map((c) => {
      // Unfiltered: the category filter runs here, so the chips can list every category nearby.
      const q: SearchServicesQuery = { cityId: c.id, limit: 100 };
      return {
        queryKey: qk.search(q),
        queryFn: () => servicesApi.search(q),
        staleTime: 60_000,
      };
    }),
  });
  const loading = results.some((r) => r.isLoading);
  const services = results.flatMap((r) => r.data?.services ?? []);
  // A Service matches if it has ANY picked category (the same rule as the API's categoryIds).
  const filtering = categoryIds.length > 0;
  const matching = filtering
    ? services.filter((s) => s.categories.some((c) => categoryIds.includes(c.id)))
    : services;
  const counts = new Map(
    loaded.map((c, i) => {
      const data = results[i]?.data;
      if (!data) return [c.id, null];
      return [c.id, filtering ? matching.filter((s) => s.cityId === c.id).length : data.total];
    }),
  );
  const visible = matching.filter((s) => regionContains(view, s));
  const clusters = mode === 'services' ? clusterByGrid(visible, view, SERVICE_CELLS) : [];
  const cityPins: CityPin[] = approved.map((city) => {
    const count = counts.get(city.id) ?? null;
    return {
      id: city.id,
      latitude: city.latitude,
      longitude: city.longitude,
      city,
      count,
      dimmed: count === 0,
    };
  });
  const cityGroups = mode === 'cities' ? clusterByGrid(cityPins, view, CITY_CELLS) : [];
  // Looked up in everything loaded, so panning the pin out of view keeps the sheet open.
  const selected = matching.find((s) => s.id === selectedId) ?? null;

  const nearest = nearestTo(approved, view);
  const focusCity =
    mode === 'services' && nearest && distanceKm(view, nearest) < FOCUS_CITY_KM ? nearest : null;
  // The tab bar steps aside while the search panel covers the map.
  const setTabBarHidden = useTabBarStore((st) => st.setHidden);
  useFocusEffect(
    useCallback(() => {
      setTabBarHidden(searchOpen);
      return () => setTabBarHidden(false);
    }, [searchOpen, setTabBarHidden]),
  );

  // Home and the AI assistant follow the City the map is looking at.
  useEffect(() => {
    if (focusCity && focusCity.id !== useCityStore.getState().city?.id) setCity(focusCity);
  }, [focusCity, setCity]);
  const nothingHere =
    !loading &&
    (mode === 'cities' ? !approved.some((c) => regionContains(view, c)) : visible.length === 0);

  const openCity = (city: City) => {
    setSelectedId(null);
    setCity(city);
    setPlace({ type: 'city', city });
    go(regionAround(city, CITY_ZOOM_DELTA));
  };
  const openCountry = (group: CountryGroup) => {
    setSelectedId(null);
    setPlace({ type: 'country', group });
    mapRef.current?.fitTo(group.cities);
    const fitted = regionFitting(group.cities);
    if (IS_WEB && fitted) setRegion(fitted);
  };
  // From the search panel: the map moves behind it and the panel stays open for a category.
  const pickPlace = (picked: PickedPlace) => {
    if (picked.type === 'city') openCity(picked.city);
    else openCountry(picked.group);
  };
  const openCityGroup = (group: Cluster<CityPin>) => {
    setSelectedId(null);
    mapRef.current?.fitTo(group.items);
    const fitted = regionFitting(group.items);
    if (IS_WEB && fitted) setRegion(fitted);
  };
  const openCluster = (cluster: Cluster<ServiceSearchResult>) => {
    const fitted = regionFitting(cluster.items, view.latitudeDelta / 4);
    if (fitted) go(fitted);
  };
  // The sheet covers the lower part of the map: move the pin into the part that stays visible.
  const selectService = (service: ServiceSearchResult) => {
    setSelectedId(service.id);
    go({
      ...view,
      latitude: service.latitude - view.latitudeDelta * 0.22,
      longitude: service.longitude,
    });
  };
  const locateMe = async () => {
    setSearchOpen(false);
    setPlace(null);
    const coords = (await location.locate()) ?? location.coords;
    if (coords) go(regionAround(coords, USER_ZOOM_DELTA));
    else setNotice(t('map.locationDenied'));
  };

  // Hint at the bottom when there is nothing to show here: where to go, or which filter to drop.
  const hintCity = nearest && !regionContains(view, nearest) ? nearest : null;
  const hintLabel = hintCity
    ? t('map.goTo', {
        city: hintCity.name,
        distance: formatDistance(distanceKm(view, hintCity)),
      })
    : filtering
      ? t('map.clearFilter')
      : null;
  const onHintPress = () => {
    if (hintCity) openCity(hintCity);
    else setCategoryIds([]);
  };
  const hint = notice ?? (nothingHere ? t('map.nothingHere') : null);

  // Chips: only the categories the experiences around here have (in the app's category order),
  // plus the picked one so it can always be cleared.
  const nearbyIds = new Set(services.flatMap((s) => s.categories.map((c) => c.id)));
  const chips = allCategories.filter((c) => nearbyIds.has(c.id) || categoryIds.includes(c.id));

  // Clear of the floating tab bar, which sits over the map on every platform.
  const bottom = FLOATING_BAR_SPACE - 10;
  const top = insets.top + 8;
  // The tab bar floats over the screen, so the sheet keeps its content above it.
  const sheetInset = FLOATING_BAR_SPACE;

  return (
    <View className="flex-1 bg-background">
      <ServicesMap
        ref={mapRef}
        initialRegion={startRegion}
        mode={mode}
        cityGroups={cityGroups}
        clusters={clusters}
        selectedServiceId={selected?.id ?? null}
        showsUserLocation={location.status === 'granted'}
        padding={{ top: top + 110, bottom: bottom + 120 }}
        onRegionChange={(r) => {
          setRegion(r);
          setNotice(null);
        }}
        onCityPress={openCity}
        onCityGroupPress={openCityGroup}
        onMapPress={() => setSelectedId(null)}
        onServicePress={selectService}
        onClusterPress={openCluster}
      />

      {/* Search bar, then category chips: the map apps' pattern of one box plus quick filters. */}
      <View className="absolute left-4 right-4" style={{ top }}>
        <Pressable
          role="button"
          accessibilityLabel={t('map.searchPlaceholder')}
          onPress={() => setSearchOpen(true)}
          className="active:scale-[0.98]"
        >
          <GlassSurface
            interactive
            colorScheme="light"
            frost
            fallbackClassName="border-glass-edge bg-transparent"
            className="h-14 flex-row items-center gap-3 rounded-2xl px-4"
          >
            <Icon as={Search} size={20} className="text-primary" />
            <View className="flex-1">
              <Text className="font-sans-semibold text-[15px] text-foreground" numberOfLines={1}>
                {focusCity?.name ?? t('map.searchTitle')}
              </Text>
              <Text className="text-[12px] text-muted-foreground" numberOfLines={1}>
                {focusCity ? t('map.count', { count: visible.length }) : t('map.searchHint')}
              </Text>
            </View>
          </GlassSurface>
        </Pressable>
      </View>
      {/* The category picker, then only the categories that are turned on (tap one to turn it off). */}
      {!searchOpen ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="absolute left-0 right-0 grow-0"
          style={{ top: top + 64 }}
          contentContainerClassName="items-center gap-2 px-4 py-1"
        >
          <Pressable
            role="button"
            accessibilityLabel={t('map.categoriesButton')}
            onPress={() => {
              setCategoriesFirst(true);
              setSearchOpen(true);
            }}
            className="h-9 flex-row items-center gap-1.5 overflow-hidden rounded-full border border-glass-edge px-3 active:opacity-80"
          >
            <Frost />
            <Icon as={SlidersHorizontal} size={15} className="text-primary" />
            <Text className="font-sans-semibold text-[13px] text-foreground">
              {t('map.categoriesButton')}
              {filtering ? ` · ${categoryIds.length}` : ''}
            </Text>
            <Icon as={ChevronDown} size={15} className="text-muted-foreground" />
          </Pressable>
          {allCategories
            .filter((c) => categoryIds.includes(c.id))
            .map((category) => (
              <CategoryPill
                key={category.id}
                category={category}
                selected
                size="sm"
                onPress={() => toggleCategory(category.id)}
              />
            ))}
          {filtering ? (
            <Pressable
              role="button"
              accessibilityLabel={t('map.clearFilter')}
              onPress={() => setCategoryIds([])}
              className="h-9 flex-row items-center gap-1 overflow-hidden rounded-full border border-glass-edge px-3 active:opacity-80"
            >
              <Frost />
              <Icon as={X} size={14} className="text-muted-foreground" />
              <Text className="font-sans-medium text-[13px] text-muted-foreground">
                {t('map.clear')}
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}

      {IS_WEB ? null : (
        <View className="absolute right-4 gap-2" style={{ top: top + 116 }}>
          <MapButton
            icon={Plus}
            label={t('map.zoomIn')}
            onPress={() => go(zoomRegion(view, 0.4))}
          />
          <MapButton
            icon={Minus}
            label={t('map.zoomOut')}
            onPress={() => go(zoomRegion(view, 2.5))}
          />
          <MapButton
            icon={LocateFixed}
            label={t('map.myLocation')}
            onPress={() => void locateMe()}
            className="mt-2"
          />
        </View>
      )}

      {hint && !selected ? (
        <View className="absolute left-4 right-4 items-center" style={{ bottom }}>
          <View className="w-full gap-2 overflow-hidden rounded-button border border-glass-edge p-4">
            <Frost />
            <Text className="text-center text-[14px] text-muted-foreground">{hint}</Text>
            {hintLabel && !notice ? (
              <Pressable
                role="button"
                onPress={onHintPress}
                className="h-11 items-center justify-center rounded-field bg-primary active:opacity-80"
              >
                <Text className="font-sans-semibold text-[14px] text-primary-foreground">
                  {hintLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <ServiceSheet
        service={selected}
        bottomInset={sheetInset}
        onClose={() => setSelectedId(null)}
      />

      <MapSearchPanel
        open={searchOpen}
        openCategories={categoriesFirst}
        top={top}
        onClose={() => {
          setSearchOpen(false);
          setCategoriesFirst(false);
        }}
        countries={countries}
        place={place}
        placeholderCity={focusCity?.name ?? null}
        categories={chips.length ? chips : allCategories}
        selectedCategoryIds={categoryIds}
        resultCount={mode === 'services' ? visible.length : matching.length}
        onPickPlace={pickPlace}
        onClearPlace={() => setPlace(null)}
        onToggleCategory={(category) => toggleCategory(category.id)}
        onClearCategories={() => setCategoryIds([])}
        onUseMyLocation={() => void locateMe()}
      />
    </View>
  );
}

function MapButton({
  icon,
  label,
  onPress,
  className,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn('active:scale-95', className)}
    >
      <GlassSurface
        interactive
        colorScheme="light"
        frost
        fallbackClassName="border-glass-edge bg-transparent"
        className="h-11 w-11 items-center justify-center rounded-icon"
      >
        <Icon as={icon} size={20} color={THEME.primary} />
      </GlassSurface>
    </Pressable>
  );
}
