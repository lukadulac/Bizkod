import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type ChoiceCardProps = Omit<PressableProps, 'children'> & {
  icon: LucideIcon;
  title: string;
  description?: string;
  selected: boolean;
  className?: string;
};

/**
 * One option of a radio group shown as a card (Register: "Find tours" / "Offer tours").
 * Put two in a row inside a View with role="radiogroup".
 */
export function ChoiceCard({
  icon,
  title,
  description,
  selected,
  className,
  ...props
}: ChoiceCardProps) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      className={cn(
        'flex-1 items-start gap-1.5 rounded-button border p-[14px] active:opacity-90',
        selected ? 'border-primary bg-primary shadow-lg shadow-ink/50' : 'border-input bg-card',
        className,
      )}
      {...props}
    >
      <View
        aria-hidden
        className={cn(
          'mb-0.5 h-[38px] w-[38px] items-center justify-center rounded-tile',
          selected ? 'bg-primary-foreground/15' : 'bg-secondary',
        )}
      >
        <Icon
          as={icon}
          size={18}
          className={selected ? 'text-primary-foreground' : 'text-foreground'}
        />
      </View>
      <Text
        className={cn(
          'font-display text-[16px]',
          selected ? 'text-primary-foreground' : 'text-foreground',
        )}
      >
        {title}
      </Text>
      {description ? (
        <Text
          className={cn(
            'text-[12px] leading-[17px]',
            selected ? 'text-primary-foreground/85' : 'text-muted-foreground',
          )}
        >
          {description}
        </Text>
      ) : null}
    </Pressable>
  );
}
