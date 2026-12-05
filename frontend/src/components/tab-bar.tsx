import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type TabItems = Record<string, { label: string; icon: LucideIcon }>;

/** Height the floating bar takes from the bottom of the screen, so content can scroll above it. */
export const TAB_BAR_SPACE = 68 + 26 + 24;

/**
 * Web only: the floating dark-glass tab bar from the design (68 px, 24 px radius, 16 px from the
 * edges), frosted with backdrop blur. iOS and Android use the native tab bar (_layout.tsx).
 */
export function TabBar({ state, navigateToTab, items }: BottomTabBarProps & { items: TabItems }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      role="tablist"
      className="absolute left-4 right-4 h-[68px] flex-row items-center justify-between rounded-sheet border border-white/25 bg-primary/75 px-2 shadow-xl shadow-ink/60 backdrop-blur-xl backdrop-saturate-150"
      style={{ bottom: Math.max(insets.bottom, 12) + 8 }}
    >
      {state.routes.map((route, index) => {
        const item = items[route.name];
        if (!item) return null;
        const active = index === state.index;
        return (
          <Pressable
            key={route.key}
            role="tab"
            aria-selected={active}
            accessibilityLabel={item.label}
            onPress={() => navigateToTab(route.key)}
            className={cn(
              'h-[52px] min-w-[60px] items-center justify-center gap-[3px] rounded-2xl px-1.5',
              active && 'bg-primary-foreground/15',
            )}
          >
            <Icon
              as={item.icon}
              size={20}
              className={active ? 'text-primary-foreground' : 'text-primary-foreground/75'}
            />
            <Text
              className={cn(
                'text-[11px] leading-[13px]',
                active
                  ? 'font-sans-semibold text-primary-foreground'
                  : 'font-sans-medium text-primary-foreground/75',
              )}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
