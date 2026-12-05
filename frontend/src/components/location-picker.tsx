import MapView, { Marker } from 'react-native-maps';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Tap or drag the pin to set a point (meeting point, a proposed city). Web: location-picker.web.tsx. */
export function LocationPicker({
  value,
  onChange,
  center,
}: {
  value: LatLng;
  onChange: (v: LatLng) => void;
  center: LatLng;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-1.5">
      <View className="h-56 overflow-hidden rounded-card border border-border">
        <MapView
          style={{ flex: 1 }}
          initialRegion={{ ...center, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
          onPress={(e) => onChange(e.nativeEvent.coordinate)}
        >
          <Marker
            coordinate={value}
            draggable
            pinColor={THEME.primary}
            onDragEnd={(e) => onChange(e.nativeEvent.coordinate)}
          />
        </MapView>
      </View>
      <Text variant="caption">{t('location.tapToSet')}</Text>
    </View>
  );
}
