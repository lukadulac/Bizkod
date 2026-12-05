import { useImperativeHandle, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import MapView, { Marker } from 'react-native-maps';

import { CityMarker, ClusterMarker, ServiceMarker } from '@/components/map-markers';
import type { ServicesMapProps } from '@/components/services-map.types';
import { categoryColor, categoryIcon, primaryCategory } from '@/lib/category-icons';
import { formatMoney } from '@/lib/format';
import { COUNTRY_SINGLE_CITY_DELTA, regionAround, type MapRegion } from '@/lib/map-geo';

// Apple Maps ignores `anchor`; it centres the view on the coordinate, so lift it by half its height
// to put the tail's tip on the point.
const PILL_OFFSET = { x: 0, y: -19 };
const BOTTOM_ANCHOR = { x: 0.5, y: 1 };
/** iOS system blue. */
const USER_DOT_BLUE = '#007AFF';

/**
 * Native map (Apple Maps on iOS, Google Maps on Android). Zoomed out it shows a marker per City;
 * zoomed in, the Services in view, grouped into clusters while they are still close together.
 * Web uses services-map.web.tsx.
 */
export function ServicesMap({
  ref,
  initialRegion,
  mode,
  cityGroups,
  clusters,
  selectedServiceId,
  showsUserLocation,
  padding,
  onRegionChange,
  onCityPress,
  onCityGroupPress,
  onMapPress,
  onServicePress,
  onClusterPress,
}: ServicesMapProps) {
  const { t } = useTranslation();
  const map = useRef<MapView>(null);
  // Camera moves asked for before the map has loaded are dropped by the native view: keep the last
  // one and run it once the map is ready.
  const ready = useRef(false);
  const pending = useRef<MapRegion | null>(null);
  const markReady = () => {
    if (ready.current) return;
    ready.current = true;
    if (pending.current) map.current?.animateToRegion(pending.current, 900);
    pending.current = null;
  };

  useImperativeHandle(ref, () => ({
    animateTo: (region, durationMs = 600) => {
      if (ready.current) map.current?.animateToRegion(region, durationMs);
      else pending.current = region;
    },
    fitTo: (points) => {
      const [only] = points;
      if (points.length === 1 && only) {
        map.current?.animateToRegion(regionAround(only, COUNTRY_SINGLE_CITY_DELTA), 600);
        return;
      }
      map.current?.fitToCoordinates(points, {
        edgePadding: { top: padding.top + 48, bottom: padding.bottom + 48, left: 64, right: 64 },
        animated: true,
      });
    },
  }));

  return (
    <MapView
      ref={map}
      style={{ flex: 1 }}
      initialRegion={initialRegion}
      showsUserLocation={showsUserLocation}
      // The app tint (forest green) would turn the location dot near-black; keep the system blue
      // people know as "you are here".
      tintColor={USER_DOT_BLUE}
      userLocationAnnotationTitle={t('map.youAreHere')}
      showsMyLocationButton={false}
      showsCompass={false}
      showsPointsOfInterests={false}
      pitchEnabled={false}
      toolbarEnabled={false}
      onMapReady={markReady}
      onPress={(e) => {
        if (e.nativeEvent.action !== 'marker-press') onMapPress();
      }}
      onRegionChangeComplete={(region) => {
        markReady();
        onRegionChange(region);
      }}
    >
      {mode === 'cities'
        ? cityGroups.map((group) => {
            const [only] = group.items;
            if (group.items.length === 1 && only) {
              const { city, count, dimmed } = only;
              return (
                <Marker
                  key={`city:${city.id}`}
                  coordinate={{ latitude: city.latitude, longitude: city.longitude }}
                  anchor={BOTTOM_ANCHOR}
                  centerOffset={PILL_OFFSET}
                  zIndex={dimmed ? 1 : 2}
                  accessibilityLabel={
                    count === null ? city.name : t('map.cityLabel', { city: city.name, count })
                  }
                  onPress={() => onCityPress(city)}
                >
                  <CityMarker name={city.name} count={count} dimmed={dimmed} />
                </Marker>
              );
            }
            // Several Cities close together: "Spain · 8 cities" when they share a country.
            const countries = new Set(group.items.map((p) => p.city.country.name));
            const cityCount = t('map.cityCount', { count: group.items.length });
            const label = countries.size === 1 ? `${[...countries][0]} · ${cityCount}` : cityCount;
            const known = group.items.filter((p) => p.count !== null);
            const total =
              known.length === group.items.length
                ? known.reduce((sum, p) => sum + (p.count ?? 0), 0)
                : null;
            return (
              <Marker
                key={group.id}
                coordinate={{ latitude: group.latitude, longitude: group.longitude }}
                anchor={BOTTOM_ANCHOR}
                centerOffset={PILL_OFFSET}
                zIndex={3}
                accessibilityLabel={t('map.cityGroupLabel', { label })}
                onPress={() => onCityGroupPress(group)}
              >
                <CityMarker name={label} count={total} dimmed={total === 0} stacked />
              </Marker>
            );
          })
        : clusters.map((cluster) => {
            if (cluster.items.length > 1) {
              return (
                <Marker
                  key={cluster.id}
                  coordinate={{ latitude: cluster.latitude, longitude: cluster.longitude }}
                  zIndex={3}
                  accessibilityLabel={t('map.clusterLabel', { count: cluster.items.length })}
                  onPress={() => onClusterPress(cluster)}
                >
                  <ClusterMarker count={cluster.items.length} />
                </Marker>
              );
            }
            const [service] = cluster.items;
            if (!service) return null;
            const selected = service.id === selectedServiceId;
            const category = primaryCategory(service.categories);
            return (
              <Marker
                key={`service:${service.id}:${selected ? 'on' : 'off'}`}
                coordinate={{ latitude: service.latitude, longitude: service.longitude }}
                anchor={BOTTOM_ANCHOR}
                centerOffset={PILL_OFFSET}
                zIndex={selected ? 10 : 4}
                accessibilityLabel={service.title}
                onPress={() => onServicePress(service)}
              >
                <ServiceMarker
                  icon={categoryIcon(category?.icon)}
                  color={categoryColor(category)}
                  price={formatMoney(service.priceAmount, service.currency)}
                  selected={selected}
                />
              </Marker>
            );
          })}
    </MapView>
  );
}
