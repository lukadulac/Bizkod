import { ImagePlus, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import type { ImageRef } from '@/api/marketplace-types';
import { Photo } from '@/components/photo';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** Ordered photo thumbnails with remove buttons and an add tile; the first one is the cover. */
export function PhotoStrip({
  photos,
  max,
  onAdd,
  onRemove,
  adding,
}: {
  photos: ImageRef[];
  max: number;
  onAdd: () => void;
  onRemove: (id: string) => void;
  adding?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {photos.map((p, i) => (
        <View key={p.id} className="relative">
          <Photo url={p.thumbnailUrl} fallbackId={p.id} className="h-24 w-24 rounded-[14px]" />
          {i === 0 ? (
            <Badge variant="scrim" className="absolute bottom-1 left-1 h-6 px-2">
              <Text>{t('serviceForm.cover')}</Text>
            </Badge>
          ) : null}
          <Pressable
            role="button"
            accessibilityLabel={t('common.remove')}
            onPress={() => onRemove(p.id)}
            className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-lg bg-ink/60"
          >
            <Icon as={X} size={14} className="text-white" />
          </Pressable>
        </View>
      ))}
      {photos.length < max ? (
        <Pressable
          role="button"
          accessibilityLabel={t('serviceForm.addPhotos')}
          disabled={adding}
          onPress={onAdd}
          className="h-24 w-24 items-center justify-center gap-1 rounded-[14px] border border-dashed border-control bg-glass-wash active:bg-muted"
        >
          <Icon as={ImagePlus} size={22} className="text-sage" />
          <Text variant="caption">
            {adding ? t('profileEdit.uploading') : `${photos.length}/${max}`}
          </Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}
