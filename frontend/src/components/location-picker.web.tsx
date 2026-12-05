import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextField } from '@/components/text-field';
import { Text } from '@/components/ui/text';

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Web has no map component here: type the coordinates (prefilled with the city center). */
export function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng;
  onChange: (v: LatLng) => void;
  center: LatLng;
}) {
  const { t } = useTranslation();
  const [lat, setLat] = useState(String(value.latitude));
  const [lng, setLng] = useState(String(value.longitude));
  const update = (nextLat: string, nextLng: string) => {
    setLat(nextLat);
    setLng(nextLng);
    const la = Number(nextLat);
    const lo = Number(nextLng);
    if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180)
      onChange({ latitude: la, longitude: lo });
  };
  return (
    <View className="gap-2">
      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <TextField
            label={t('location.latitude')}
            value={lat}
            onChangeText={(v) => update(v, lng)}
            keyboardType="numbers-and-punctuation"
          />
        </View>
        <View className="flex-1">
          <TextField
            label={t('location.longitude')}
            value={lng}
            onChangeText={(v) => update(lat, v)}
            keyboardType="numbers-and-punctuation"
          />
        </View>
      </View>
      <Text variant="caption">{t('location.webNote')}</Text>
    </View>
  );
}
