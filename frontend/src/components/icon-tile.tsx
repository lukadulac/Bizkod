import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

/** 38 px soft-green square with an icon, used in list rows, cards and the role picker. */
export function IconTile({
  icon,
  className,
  iconClassName,
}: {
  icon: LucideIcon;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <View
      aria-hidden
      className={cn(
        'h-[38px] w-[38px] items-center justify-center rounded-tile bg-secondary',
        className,
      )}
    >
      <Icon as={icon} size={18} className={cn('text-secondary-foreground', iconClassName)} />
    </View>
  );
}
