import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { locationsApi, qk } from '@/api/marketplace';
import { useCityStore } from '@/store/city-store';

/** The city being explored; picks the first approved city (Barcelona in the seed) on first use. */
export function useCurrentCity() {
  const city = useCityStore((s) => s.city);
  const setCity = useCityStore((s) => s.setCity);
  const cities = useQuery({ queryKey: qk.cities(), queryFn: () => locationsApi.cities() });

  useEffect(() => {
    if (city || !cities.data?.length) return;
    const first = cities.data.find((c) => c.status === 'approved') ?? cities.data[0];
    if (first) setCity(first);
  }, [city, cities.data, setCity]);

  return { city, cities };
}
