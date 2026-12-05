import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type PressableProps } from 'react-native';

import { GlassSurface } from '@/components/glass';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

type GlassIconButtonProps = Omit<PressableProps, 'children'> & {
  icon: LucideIcon;
  /** Required: icon-only buttons need a spoken name. */
  accessibilityLabel: string;
  size?: 'default' | 'sm';
  /** 'clear' over photos and maps, 'regular' on the green header. */
  variant?: 'regular' | 'clear';
  /** Icon color; white suits the header and photos. */
  iconClassName?: string;
  className?: string;
};

/**
 * Liquid Glass icon button (back, save, notifications). On iOS 26+ it is real system glass with the
 * native press shimmer; elsewhere a translucent square.
 */
export function GlassIconButton({
  icon,
  size = 'default',
  variant = 'regular',
  iconClassName,
  className,
  ...props
}: GlassIconButtonProps) {
  const box = size === 'sm' ? 'h-9 w-9 rounded-tile' : 'h-11 w-11 rounded-icon';
  return (
    <Pressable
      role="button"
      hitSlop={size === 'sm' ? 4 : 0}
      className={cn(box, 'active:scale-95', className)}
      {...props}
    >
      <GlassSurface
        variant={variant}
        interactive
        className={cn(box, 'items-center justify-center')}
      >
        <Icon
          as={icon}
          size={size === 'sm' ? 16 : 20}
          className={cn('text-white', iconClassName)}
        />
      </GlassSurface>
    </Pressable>
  );
}

/** The same glass square, decorative (e.g. the app mark next to the app name). */
export function GlassIconTile({ icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <GlassSurface className={cn('h-10 w-10 items-center justify-center rounded-[13px]', className)}>
      <Icon as={icon} size={20} className="text-primary-foreground" />
    </GlassSurface>
  );
}
