import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: { box: 'h-10 w-10 rounded-[13px]', text: 'text-[14px]' },
  md: { box: 'h-[60px] w-[60px] rounded-button', text: 'text-[20px]' },
  lg: { box: 'h-[88px] w-[88px] rounded-[26px]', text: 'text-[28px]' },
} as const;

/** Sand square with the person's initials; the design uses it wherever there's no photo. */
export function InitialsAvatar({
  name,
  size = 'sm',
  className,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <View
      aria-hidden
      className={cn('items-center justify-center bg-accent', SIZES[size].box, className)}
    >
      <Text className={cn('font-display text-accent-foreground', SIZES[size].text)}>
        {initials}
      </Text>
    </View>
  );
}
