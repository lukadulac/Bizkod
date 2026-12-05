import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { LatLng } from '@/lib/map-geo';

type LocationState =
  | { status: 'pending'; coords: null }
  | { status: 'granted'; coords: LatLng | null }
  | { status: 'denied'; coords: null };

function toLatLng(position: Location.LocationObject): LatLng {
  return { latitude: position.coords.latitude, longitude: position.coords.longitude };
}

/**
 * Asks for "while using the app" permission, reports the last known position at once and then a
 * fresh fix. Resolves with the best position found, or null.
 */
async function readLocation(report: (state: LocationState) => void): Promise<LatLng | null> {
  let best: LatLng | null = null;
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      report({ status: 'denied', coords: null });
      return null;
    }
    const last = await Location.getLastKnownPositionAsync();
    if (last) {
      best = toLatLng(last);
      report({ status: 'granted', coords: best });
    }
    best = toLatLng(
      await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    );
    report({ status: 'granted', coords: best });
  } catch {
    // No fresh fix (simulator without a location, GPS off): keep the last known one, if any.
    if (!best) report({ status: 'denied', coords: null });
  }
  return best;
}

/** The device's position for the Map tab. `locate` asks again (the "my location" button). */
export function useUserLocation() {
  const [state, setState] = useState<LocationState>({ status: 'pending', coords: null });

  useEffect(() => {
    let active = true;
    void readLocation((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const locate = useCallback(() => readLocation(setState), []);

  return { ...state, locate };
}
