import type { Ref } from 'react';

import type { City, ServiceSearchResult } from '@/api/marketplace-types';
import type { Cluster, LatLng, MapRegion } from '@/lib/map-geo';

/** 'cities' when zoomed out (one marker per City), 'services' when zoomed in. */
export type MapMode = 'cities' | 'services';

/** A City marker; carries its own id and position so Cities can be clustered when zoomed out. */
export interface CityPin extends LatLng {
  id: string;
  city: City;
  count: number | null;
  dimmed: boolean;
}

/** Imperative camera controls the Map screen calls (zoom buttons, search results, my location). */
export interface ServicesMapHandle {
  animateTo: (region: MapRegion, durationMs?: number) => void;
  fitTo: (points: LatLng[]) => void;
}

export interface ServicesMapProps {
  ref?: Ref<ServicesMapHandle>;
  initialRegion: MapRegion;
  mode: MapMode;
  /** Cities in 'cities' mode; nearby ones grouped while zoomed far out. */
  cityGroups: Cluster<CityPin>[];
  clusters: Cluster<ServiceSearchResult>[];
  selectedServiceId: string | null;
  showsUserLocation: boolean;
  /** Space covered by floating UI, so fitted regions stay clear of it. */
  padding: { top: number; bottom: number };
  onRegionChange: (region: MapRegion) => void;
  onCityPress: (city: City) => void;
  onCityGroupPress: (group: Cluster<CityPin>) => void;
  /** A tap on the map itself, not on a marker. */
  onMapPress: () => void;
  onServicePress: (service: ServiceSearchResult) => void;
  onClusterPress: (cluster: Cluster<ServiceSearchResult>) => void;
}
