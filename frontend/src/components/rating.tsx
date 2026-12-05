import { Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Rating as RatingValue } from '@/api/marketplace-types';
import { cn } from '@/lib/utils';

/** "★ 4.8 (12)" or "New" when there are no published reviews yet. */
export function Rating({
  rating,
  light = false,
  className,
}: {
  rating: RatingValue;
  light?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const avg = rating.average === null ? null : rating.average.toFixed(1);
  const count = rating.count;
  const color = light ? 'text-white' : 'text-foreground';
  return (
    <View className={cn('flex-row items-center gap-1', className)}>
      <Icon
        as={Star}
        size={13}
        className={cn(light ? 'text-white' : 'text-sage')}
        fill={light ? '#FFFFFF' : '#6B7F5B'}
      />
      <Text className={cn('font-sans-semibold text-[13px]', color)}>{avg ?? t('common.new')}</Text>
      {avg && count > 0 ? (
        <Text className={cn('text-[13px]', light ? 'text-white/80' : 'text-muted-foreground')}>
          ({count})
        </Text>
      ) : null}
    </View>
  );
}

/** Five tappable stars for writing a review. */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useTranslation();
  return (
    <View role="radiogroup" className="flex-row gap-2">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          role="radio"
          aria-checked={value === n}
          accessibilityLabel={t('reviews.stars', { count: n })}
          onPress={() => onChange(n)}
          className="p-1"
        >
          <Icon
            as={Star}
            size={34}
            className={n <= value ? 'text-primary' : 'text-control'}
            fill={n <= value ? '#2E3A2F' : 'transparent'}
          />
        </Pressable>
      ))}
    </View>
  );
}
