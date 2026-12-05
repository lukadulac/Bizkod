import MapView, { Marker } from 'react-native-maps';

import type { City, ServiceSearchResult } from '@/api/marketplace-types';
import { THEME } from '@/lib/theme';
import { formatMoney } from '@/lib/format';

/** Native map with one pin per Service at its meeting point. Web uses services-map.web.tsx. */
export function ServicesMap({
  city,
  services,
  selectedId,
  onSelect,
}: {
  city: City;
  services: ServiceSearchResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <MapView
      style={{ flex: 1 }}
      initialRegion={{
        latitude: city.latitude,
        longitude: city.longitude,
        latitudeDelta: 0.12,
        longitudeDelta: 0.12,
      }}
      key={city.id}
    >
      {services.map((s) => (
        <Marker
          key={s.id}
          coordinate={{ latitude: s.latitude, longitude: s.longitude }}
          title={s.title}
          description={formatMoney(s.priceAmount, s.currency)}
          pinColor={s.id === selectedId ? THEME.primary : THEME.sage}
          onPress={() => onSelect(s.id)}
        />
      ))}
    </MapView>
  );
}
