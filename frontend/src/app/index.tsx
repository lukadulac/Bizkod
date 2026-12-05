import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { config } from '@/lib/config';

// Placeholder ekran: potvrđuje da rade Expo Router, NativeWind i i18n. Zamenjuje ga auth tok.
export default function Index() {
  const { t } = useTranslation();

  return (
    <View className="flex-1 items-center justify-center gap-2 bg-white px-6">
      <Text className="text-3xl font-bold text-neutral-900">{t('common.appName')}</Text>
      <Text className="text-center text-base text-neutral-600">{t('common.tagline')}</Text>
      <Text className="mt-6 text-xs text-neutral-400">
        {t('setup.apiUrl', { url: config.apiUrl })}
      </Text>
    </View>
  );
}
