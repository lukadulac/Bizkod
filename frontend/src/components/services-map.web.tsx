import { MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { City, ServiceSearchResult } from '@/api/marketplace-types';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** react-native-maps has no web build: show the pins as a simple note; the list below still works. */
export function ServicesMap({
  city,
  services,
}: {
  city: City;
  services: ServiceSearchResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-secondary px-8">
      <Icon as={MapPin} size={28} className="text-sage" />
      <Text className="text-center font-display text-[18px]">
        {t('map.webTitle', { city: city.name })}
      </Text>
      <Text className="text-center text-[14px] text-muted-foreground">
        {t('map.webBody', { count: services.length })}
      </Text>
    </View>
  );
}
