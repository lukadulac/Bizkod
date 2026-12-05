import { MapPin } from 'lucide-react-native';
import { useImperativeHandle } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ServicesMapProps } from '@/components/services-map.types';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/**
 * react-native-maps has no web build: show a note instead. Search and the category chips still
 * work, and the Services list below the note follows them.
 */
export function ServicesMap({ ref, clusters }: ServicesMapProps) {
  const { t } = useTranslation();
  useImperativeHandle(ref, () => ({ animateTo: () => {}, fitTo: () => {} }));
  const count = clusters.reduce((sum, c) => sum + c.items.length, 0);
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-secondary px-8">
      <Icon as={MapPin} size={28} className="text-sage" />
      <Text className="text-center font-display text-[18px]">{t('map.webTitle')}</Text>
      <Text className="text-center text-[14px] text-muted-foreground">
        {t('map.webBody', { count })}
      </Text>
    </View>
  );
}
