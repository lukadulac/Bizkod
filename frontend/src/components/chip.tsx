import { Pressable, type PressableProps } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type ChipProps = Omit<PressableProps, 'children'> & {
  label: string;
  selected?: boolean;
  className?: string;
};

/** Filter chip (categories on Home, chat suggestions): white glass, forest green when selected. */
export function Chip({ label, selected = false, className, ...props }: ChipProps) {
  return (
    <Pressable
      role="button"
      aria-pressed={selected}
      className={cn(
        'h-10 shrink-0 items-center justify-center rounded-tile border px-4 shadow-sm shadow-ink/10 active:opacity-80',
        selected ? 'border-primary bg-primary' : 'border-transparent bg-glass',
        className,
      )}
      {...props}
    >
      <Text
        className={cn(
          'font-sans-semibold text-[14px]',
          selected ? 'text-primary-foreground' : 'text-foreground',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
