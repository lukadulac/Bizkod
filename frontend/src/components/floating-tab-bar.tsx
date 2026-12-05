import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { X, type LucideIcon } from 'lucide-react-native';
import { createContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Frost } from '@/components/frost';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useTabBarStore } from '@/store/tab-bar-store';

/**
 * True inside a layout that uses the floating bar, so screens leave room for it themselves
 * (Screen reads it; the native tab bar insets the content on its own instead).
 */
export const FloatingTabBarContext = createContext(false);

/** Room a screen leaves at the bottom so its content can scroll clear of the floating bar. */
export const FLOATING_BAR_SPACE = 118;

const BAR_HEIGHT = 64;
const CENTER_SIZE = 64;
const SPRING = { useNativeDriver: true, damping: 16, stiffness: 220, mass: 0.8 } as const;

/** One destination in the bar: a route of the tab navigator, its icon and label. */
export type BarItem = {
  route: string;
  icon: LucideIcon;
  label: string;
  /** Small count on the icon, e.g. requests waiting for an answer. */
  badge?: number;
};

/**
 * The raised centre button: a tab of its own (`route`, e.g. the Host's Home) or a menu that fans
 * out `choices` above the bar (the Tourist's Search: AI and Map).
 */
export type CenterButton =
  | { route: string; icon: LucideIcon; label: string }
  | { choices: BarItem[]; icon: LucideIcon; label: string };

export type FloatingTabBarConfig = {
  /** Tabs left and right of the centre button, all on the same level. */
  left: BarItem[];
  right: BarItem[];
  center: CenterButton;
};

/** Gap between the centres of two neighbouring fanned-out choices (56 px button + 40 px gap). */
const CHOICE_PITCH = 96;

/**
 * The app's tab bar on every platform (Tourist and Host): a see-through frosted pill floating
 * over the content, tabs on both sides of a raised round centre button. The centre button is
 * either a tab itself or fans out more destinations above the bar.
 */
export function FloatingTabBar({
  state,
  navigateToTab,
  config,
}: BottomTabBarProps & { config: FloatingTabBarConfig }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(progress, { ...SPRING, toValue: open ? 1 : 0 }).start();
  }, [open, progress]);

  // Put away while a screen needs the whole screen (map search panel, chat keyboard).
  const hidden = useTabBarStore((s) => s.hidden);
  const [away] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(away, { ...SPRING, toValue: hidden ? 1 : 0 }).start();
  }, [hidden, away]);

  const current = state.routes[state.index]?.name;
  const go = (name: string) => {
    setOpen(false);
    const route = state.routes.find((r) => r.name === name);
    if (route) navigateToTab(route.key);
  };

  const bottom = Math.max(insets.bottom - 6, 14);
  const center = config.center;
  const choices = 'choices' in center ? center.choices : [];
  const centerActive = 'route' in center && current === center.route;
  const pressCenter = () => ('route' in center ? go(center.route) : setOpen((o) => !o));

  const lift = (distance: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });

  return (
    <>
      {/* Scrim while the choices are open: tap anywhere to fold them back. */}
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: progress }}
      >
        <Pressable
          accessibilityLabel={t('tabBar.close')}
          onPress={() => setOpen(false)}
          className="flex-1 bg-ink/35"
        />
      </Animated.View>

      <Animated.View
        pointerEvents={hidden ? 'none' : 'box-none'}
        className="absolute left-0 right-0 items-center"
        style={{
          bottom,
          opacity: away.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [
            { translateY: away.interpolate({ inputRange: [0, 1], outputRange: [0, 140] }) },
          ],
        }}
      >
        {/* The fanned-out choices, rising from the centre button. */}
        <Animated.View
          pointerEvents={open ? 'box-none' : 'none'}
          className="mb-5 flex-row gap-10"
          style={{ opacity: progress }}
        >
          {choices.map((choice, i) => {
            // Each choice starts at the centre button and slides out to its place in the row.
            const fromCentre = ((choices.length - 1) / 2 - i) * CHOICE_PITCH * 0.75;
            return (
              <Animated.View
                key={choice.route}
                style={{ transform: [{ translateY: lift(40) }, { translateX: lift(fromCentre) }] }}
              >
                <Choice
                  icon={choice.icon}
                  label={choice.label}
                  active={current === choice.route}
                  onPress={() => go(choice.route)}
                />
              </Animated.View>
            );
          })}
        </Animated.View>

        <View className="w-full px-6" pointerEvents="box-none">
          <View
            role="tablist"
            className="flex-row items-center overflow-hidden rounded-full border border-glass-edge"
            style={{ height: BAR_HEIGHT }}
          >
            <Frost />
            {config.left.map((item) => (
              <SideTab
                key={item.route}
                item={item}
                active={current === item.route}
                onPress={() => go(item.route)}
              />
            ))}
            <View style={{ width: CENTER_SIZE + 16 }} />
            {config.right.map((item) => (
              <SideTab
                key={item.route}
                item={item}
                active={current === item.route}
                onPress={() => go(item.route)}
              />
            ))}
          </View>

          {/* Raised centre button: a tab, or a menu that shows ✕ while its choices are open. */}
          <View
            pointerEvents="box-none"
            className="absolute left-0 right-0 items-center"
            style={{ top: -(CENTER_SIZE - BAR_HEIGHT) / 2 - 14 }}
          >
            <Pressable
              role={'route' in center ? 'tab' : 'button'}
              aria-selected={'route' in center ? centerActive : undefined}
              aria-expanded={'choices' in center ? open : undefined}
              accessibilityLabel={open ? t('tabBar.close') : center.label}
              onPress={pressCenter}
              className="items-center justify-center rounded-full border-4 border-white/80 bg-primary shadow-xl shadow-black/35 active:scale-95"
              style={{ width: CENTER_SIZE, height: CENTER_SIZE }}
            >
              <Icon as={open ? X : center.icon} size={26} color={THEME.primaryForeground} />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </>
  );
}

function SideTab({
  item,
  active,
  onPress,
}: {
  item: BarItem;
  active: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const badge = item.badge ?? 0;
  return (
    <Pressable
      role="tab"
      aria-selected={active}
      accessibilityLabel={
        badge ? t('tabBar.withBadge', { label: item.label, count: badge }) : item.label
      }
      onPress={onPress}
      className="h-full flex-1 items-center justify-center gap-0.5 active:opacity-70"
    >
      <View>
        <Icon as={item.icon} size={22} color={active ? THEME.primary : THEME.mutedForeground} />
        {badge > 0 ? (
          <View className="absolute -right-2.5 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1">
            <Text className="font-sans-semibold text-[10px] leading-[12px] text-destructive-foreground">
              {badge > 9 ? '9+' : badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        className={cn(
          'text-[11px] leading-[13px]',
          active ? 'font-sans-semibold text-primary' : 'font-sans-medium text-muted-foreground',
        )}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}

/** One of the buttons the centre button fans out. */
function Choice({
  icon,
  label,
  active,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="items-center gap-1.5 active:scale-95"
    >
      <View
        className="h-14 w-14 items-center justify-center rounded-full border-2 border-white shadow-lg shadow-black/30"
        style={{ backgroundColor: active ? THEME.sage : THEME.card }}
      >
        <Icon as={icon} size={24} color={active ? '#FFFFFF' : THEME.primary} />
      </View>
      <View className="overflow-hidden rounded-full border border-glass-edge px-2.5 py-0.5">
        <Frost />
        <Text className="font-sans-semibold text-[12px] text-foreground">{label}</Text>
      </View>
    </Pressable>
  );
}
