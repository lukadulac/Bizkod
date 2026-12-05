import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

/*
 * Custom marker views drawn inside react-native-maps <Marker>. Each ends in a small tail whose tip
 * is the coordinate, so markers use anchor {0.5, 1} (Android) and centerOffset (Apple Maps).
 */

/** Height of the tail below each pill; marker callers offset by half the marker height. */
function Tail({ className }: { className: string }) {
  return <View className={cn('-mt-[7px] h-3 w-3 rotate-45 rounded-[2px]', className)} />;
}

/**
 * Zoomed out: one marker per City with its number of experiences. `stacked` draws a second pill
 * behind it for a group of Cities. Cities without experiences turn light instead of fading, so
 * overlapping markers stay readable.
 */
export function CityMarker({
  name,
  count,
  dimmed,
  stacked = false,
}: {
  name: string;
  /** Null while the count is loading or too many Cities are in view to count them. */
  count: number | null;
  dimmed: boolean;
  stacked?: boolean;
}) {
  return (
    <View className={cn('items-center', stacked && 'pt-1')}>
      {stacked ? (
        <View
          className={cn(
            'absolute bottom-[6px] left-1.5 right-1.5 top-0 rounded-full border-2 border-card',
            dimmed ? 'bg-muted' : 'bg-sage',
          )}
        />
      ) : null}
      <View
        className={cn(
          'flex-row items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3.5 shadow-md shadow-black/30',
          dimmed ? 'border-border bg-card' : 'border-card bg-primary',
        )}
      >
        <View
          className={cn(
            'h-7 min-w-7 items-center justify-center rounded-full px-1.5',
            dimmed ? 'bg-muted' : 'bg-accent',
          )}
        >
          <Text
            className={cn(
              'font-sans-semibold text-[13px]',
              dimmed ? 'text-muted-foreground' : 'text-primary',
            )}
          >
            {count ?? '·'}
          </Text>
        </View>
        <Text
          className={cn(
            'font-display text-[15px]',
            dimmed ? 'text-muted-foreground' : 'text-primary-foreground',
          )}
        >
          {name}
        </Text>
      </View>
      <Tail className={dimmed ? 'bg-card' : 'bg-primary'} />
    </View>
  );
}

/**
 * Zoomed in: one marker per Service at its meeting point, in its category's colour with the
 * category icon and the price. Selected, the whole pill takes the colour.
 */
export function ServiceMarker({
  icon,
  color,
  price,
  selected,
}: {
  icon: LucideIcon;
  /** "#RRGGBB" from the category; dynamic, so it goes in `style`. */
  color: string;
  price: string;
  selected: boolean;
}) {
  return (
    <View className="items-center" style={{ transform: [{ scale: selected ? 1.1 : 1 }] }}>
      <View
        className="flex-row items-center gap-1.5 rounded-full border-2 border-card py-1 pl-1 pr-3 shadow-md shadow-black/25"
        style={{ backgroundColor: selected ? color : THEME.card }}
      >
        <View
          className="h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: selected ? 'rgba(255,255,255,0.25)' : color }}
        >
          <Icon as={icon} size={14} color="#FFFFFF" />
        </View>
        <Text
          className={cn(
            'font-sans-semibold text-[13px]',
            selected ? 'text-white' : 'text-foreground',
          )}
        >
          {price}
        </Text>
      </View>
      <View
        className="-mt-[7px] h-3 w-3 rotate-45 rounded-[2px]"
        style={{ backgroundColor: selected ? color : THEME.card }}
      />
    </View>
  );
}

/** Between the two: nearby Services grouped into one bubble; tapping zooms in to split it. */
export function ClusterMarker({ count }: { count: number }) {
  const size = count < 10 ? 'h-11 w-11' : count < 100 ? 'h-12 w-12' : 'h-14 w-14';
  return (
    <View className="items-center justify-center rounded-full bg-sage/30 p-1.5">
      <View
        className={cn(
          'items-center justify-center rounded-full border-2 border-card bg-sage shadow-md shadow-black/25',
          size,
        )}
      >
        <Text className="font-display text-[15px] text-primary-foreground">{count}</Text>
      </View>
    </View>
  );
}
