import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { UserBlock } from '@/api/marketplace-types';
import { InitialsAvatar } from '@/components/initials-avatar';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** "Your host" card; tourists choose the person as much as the Service (CONTEXT.md). */
export function GuideBlock({ guide, label }: { guide: UserBlock; label?: string }) {
  const { t } = useTranslation();
  const name = `${guide.firstName} ${guide.lastName}`;
  return (
    <Pressable
      role="link"
      onPress={() => router.push({ pathname: '/guides/[id]', params: { id: guide.id } })}
      className="flex-row items-center gap-[14px] rounded-card bg-glass p-[14px] shadow-md shadow-ink/10 active:opacity-90"
    >
      {guide.avatar ? (
        <Photo
          url={guide.avatar.thumbnailUrl}
          fallbackId={guide.id}
          className="h-[60px] w-[60px] rounded-button"
        />
      ) : (
        <InitialsAvatar name={name} size="md" />
      )}
      <View className="flex-1 gap-1">
        <Text variant="caption">{label ?? t('services.yourHost')}</Text>
        <Text className="font-display text-[18px]">{name}</Text>
        <View className="flex-row items-center gap-2">
          <Rating rating={guide.rating} />
          {guide.languages.length ? (
            <Text variant="caption">· {guide.languages.join(', ').toUpperCase()}</Text>
          ) : null}
        </View>
      </View>
      <Icon as={ChevronRight} size={18} className="text-sage" />
    </Pressable>
  );
}
