/** Map geometry for the Map tab: regions, zoom levels, distances and marker clustering. */

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Same shape as react-native-maps' Region, kept here so web code doesn't import the native map. */
export interface MapRegion extends LatLng {
  latitudeDelta: number;
  longitudeDelta: number;
}

/**
 * Zoom level where City markers expand into their Services: above this latitude span (degrees,
 * about 40 km) the map shows one marker per City.
 */
export const CITY_LEVEL_DELTA = 0.35;
/** Span used when the map opens a City (whole city visible). */
export const CITY_ZOOM_DELTA = 0.12;
/** Span used when the map centres on the user. */
export const USER_ZOOM_DELTA = 0.15;
/** Span used when a Country has a single City. */
export const COUNTRY_SINGLE_CITY_DELTA = 0.8;

const MIN_DELTA = 0.002;
const MAX_DELTA = 120;

export function clampDelta(delta: number) {
  return Math.min(MAX_DELTA, Math.max(MIN_DELTA, delta));
}

export function regionAround(center: LatLng, delta: number): MapRegion {
  return {
    latitude: center.latitude,
    longitude: center.longitude,
    latitudeDelta: delta,
    longitudeDelta: delta,
  };
}

/** The region scaled around its centre: factor < 1 zooms in, > 1 zooms out. */
export function zoomRegion(region: MapRegion, factor: number): MapRegion {
  return {
    ...region,
    latitudeDelta: clampDelta(region.latitudeDelta * factor),
    longitudeDelta: clampDelta(region.longitudeDelta * factor),
  };
}

/** Smallest region holding every point, with some margin (the caller still pads for overlays). */
export function regionFitting(points: LatLng[], minDelta = 1): MapRegion | null {
  if (points.length === 0) return null;
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: clampDelta(Math.max(minDelta, (north - south) * 1.5)),
    longitudeDelta: clampDelta(Math.max(minDelta, (east - west) * 1.5)),
  };
}

/** Signed longitude difference in (-180, 180], so regions across the antimeridian still work. */
function lngDiff(a: number, b: number) {
  return ((((a - b) % 360) + 540) % 360) - 180;
}

/** True when the point is inside the region; `margin` grows the region by that share on each side. */
export function regionContains(region: MapRegion, point: LatLng, margin = 0) {
  const halfLat = (region.latitudeDelta / 2) * (1 + margin);
  const halfLng = (region.longitudeDelta / 2) * (1 + margin);
  return (
    Math.abs(point.latitude - region.latitude) <= halfLat &&
    Math.abs(lngDiff(point.longitude, region.longitude)) <= halfLng
  );
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestTo<T extends LatLng>(items: T[], point: LatLng): T | null {
  let best: T | null = null;
  let bestKm = Infinity;
  for (const item of items) {
    const km = distanceKm(item, point);
    if (km < bestKm) {
      best = item;
      bestKm = km;
    }
  }
  return best;
}

export interface Cluster<T> extends LatLng {
  /** Stable while the same items stay together, so markers don't flicker between renders. */
  id: string;
  items: T[];
}

/**
 * Grid clustering: items in the same grid cell merge into one marker. The cell is the screen width
 * divided by `cellsAcross` (wide markers need fewer cells), rounded to a power of two so small pans
 * and zooms don't regroup the markers.
 */
export function clusterByGrid<T extends LatLng & { id: string }>(
  items: T[],
  region: MapRegion,
  cellsAcross: number,
): Cluster<T>[] {
  const cell = 2 ** Math.round(Math.log2(region.longitudeDelta / cellsAcross));
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const key = `${Math.floor(item.latitude / cell)}:${Math.floor(item.longitude / cell)}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(item);
    else cells.set(key, [item]);
  }
  return [...cells.values()].map((group) => {
    const ids = group.map((i) => i.id).sort();
    return {
      id: group.length === 1 ? ids.join('') : `cluster:${ids.join(',')}`,
      latitude: group.reduce((sum, i) => sum + i.latitude, 0) / group.length,
      longitude: group.reduce((sum, i) => sum + i.longitude, 0) / group.length,
      items: group,
    };
  });
}

/** "841 km" / "12 km" / "800 m". */
export function formatDistance(km: number) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${Math.round(km).toLocaleString('en-IE')} km`;
}
