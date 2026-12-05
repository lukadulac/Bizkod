import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

/** A row's leading icon, bare (no tile behind it), in a 38 px tall slot so rows keep their height. */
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
    <View aria-hidden className={cn('h-[38px] w-6 items-center justify-center', className)}>
      <Icon as={icon} size={20} className={cn('text-primary', iconClassName)} />
    </View>
  );
}
