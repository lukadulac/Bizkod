import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

const GLASS = 'items-center justify-center rounded-icon border border-white/40 bg-white/15';

type GlassIconButtonProps = Omit<PressableProps, 'children'> & {
  icon: LucideIcon;
  /** Required: icon-only buttons need a spoken name. */
  accessibilityLabel: string;
  size?: 'default' | 'sm';
  className?: string;
};

/** Translucent icon button used on the dark header and over photos (back, save, notifications). */
export function GlassIconButton({
  icon,
  size = 'default',
  className,
  ...props
}: GlassIconButtonProps) {
  return (
    <Pressable
      role="button"
      hitSlop={size === 'sm' ? 4 : 0}
      className={cn(
        GLASS,
        size === 'sm' ? 'h-9 w-9 rounded-tile' : 'h-11 w-11',
        'active:opacity-80',
        className,
      )}
      {...props}
    >
      <Icon as={icon} size={size === 'sm' ? 16 : 20} className="text-white" />
    </Pressable>
  );
}

/** The same glass square, decorative (e.g. the app mark next to the app name). */
export function GlassIconTile({ icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <View aria-hidden className={cn(GLASS, 'h-10 w-10 rounded-[13px]', className)}>
      <Icon as={icon} size={20} className="text-primary-foreground" />
    </View>
  );
}
