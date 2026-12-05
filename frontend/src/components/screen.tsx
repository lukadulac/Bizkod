import { useContext } from 'react';
import type { ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageGlows } from '@/components/frost';
import { HeroHeader } from '@/components/hero-header';
import { FLOATING_BAR_SPACE, FloatingTabBarContext } from '@/components/floating-tab-bar';
import { TAB_BAR_SPACE } from '@/components/tab-bar';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

type ScreenProps = {
  /** Content of the green header (HeaderBar, title, search…). */
  header: ReactNode;
  children: ReactNode;
  /** Screen sits inside the tab bar. */
  withTabBar?: boolean;
  /** Pull to refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Pinned under the scroll area (e.g. a Reserve bar). */
  footer?: ReactNode;
  contentClassName?: string;
};

/**
 * Standard screen: green header pinned at the top while the content scrolls under it, a grey page with soft glows behind
 * its glass cards, optional refresh.
 *
 * Inside the native tab bar the bottom safe-area inset already includes the (Liquid Glass) bar, so
 * content scrolls under it and stays reachable. The ScrollView is the screen's root so the native
 * tab bar can minimize on scroll and scroll to top when its tab is tapped again.
 */
export function Screen({
  header,
  children,
  withTabBar,
  onRefresh,
  refreshing = false,
  footer,
  contentClassName,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  // iOS native tabs inset the first scroll view for the status bar and the tab bar themselves;
  // Android native tabs wrap the screen in a bottom safe area. Only the web bar needs manual room.
  // The Tourist floating bar is drawn by us on every platform: it needs manual room too.
  const floating = useContext(FloatingTabBarContext);
  const nativeTabs = withTabBar && Platform.OS !== 'web' && !floating;
  const barSpace = floating ? FLOATING_BAR_SPACE : TAB_BAR_SPACE;
  const bottom = footer ? 24 : withTabBar ? (nativeTabs ? 32 : barSpace) : insets.bottom + 32;
  const headerTopInset = !(nativeTabs && Platform.OS === 'ios');

  const scroll = (
    <ScrollView
      className="flex-1 bg-background"
      keyboardShouldPersistTaps="handled"
      // The green header (child 1, after the filler) stays pinned at the top while content scrolls.
      stickyHeaderIndices={[1]}
      contentContainerStyle={{ paddingBottom: bottom }}
      refreshControl={
        onRefresh ? (
          // White: the spinner shows over the green header.
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={THEME.primaryForeground}
          />
        ) : undefined
      }
    >
      {/* Green above the header, so pulling down (bounce, refresh) never reveals the cream page. */}
      <View
        aria-hidden
        pointerEvents="none"
        className="absolute -top-[800px] left-0 right-0 h-[800px] bg-primary"
      />
      <HeroHeader className="pb-6" topInset={headerTopInset}>
        {header}
      </HeroHeader>
      <View className={cn('gap-6 px-5 pt-5', contentClassName)}>
        <PageGlows />
        {children}
      </View>
    </ScrollView>
  );

  if (!footer) return scroll;
  return (
    <View className="flex-1 bg-background">
      {scroll}
      <View
        className="border-t border-border bg-background px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        {footer}
      </View>
    </View>
  );
}

/** Section title with an optional action on the right ("Current tours · See all"). */
export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="h3" role="heading" className="flex-1">
        {title}
      </Text>
      {action}
    </View>
  );
}
