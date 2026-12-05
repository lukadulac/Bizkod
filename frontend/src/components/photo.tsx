import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { SceneArt, type SceneKind } from '@/components/scene-art';
import { absoluteUrl } from '@/lib/config';
import { cn } from '@/lib/utils';

const SCENES: SceneKind[] = ['food', 'walk', 'night'];

/** A stable illustration per id, for Services that have no photo yet. */
export function sceneFor(id: string): SceneKind {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return SCENES[hash % SCENES.length] ?? 'food';
}

/** A rounded photo from the API, or the design's illustration when there is none. */
export function Photo({
  url,
  fallbackId,
  className,
  style,
}: {
  url?: string | null;
  fallbackId: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const src = absoluteUrl(url);
  return (
    <View className={cn('overflow-hidden bg-muted', className)} style={style}>
      {src ? (
        <Image
          source={{ uri: src }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <SceneArt kind={sceneFor(fallbackId)} />
      )}
    </View>
  );
}
