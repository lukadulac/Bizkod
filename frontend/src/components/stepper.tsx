import { Minus, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** − value + control (guests, repeat weeks). */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const { t } = useTranslation();
  const button = (disabled: boolean) =>
    cn(
      'h-11 w-11 items-center justify-center rounded-icon border border-input bg-card',
      disabled ? 'opacity-40' : 'active:bg-muted',
    );
  return (
    <View className="flex-row items-center gap-3" accessibilityLabel={label}>
      <Pressable
        role="button"
        accessibilityLabel={t('common.decrease', { label })}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        className={button(value <= min)}
      >
        <Icon as={Minus} size={18} />
      </Pressable>
      <Text aria-live="polite" className="w-8 text-center font-display text-[20px]">
        {value}
      </Text>
      <Pressable
        role="button"
        accessibilityLabel={t('common.increase', { label })}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        className={button(value >= max)}
      >
        <Icon as={Plus} size={18} />
      </Pressable>
    </View>
  );
}
