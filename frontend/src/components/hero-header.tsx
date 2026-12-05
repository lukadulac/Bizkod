import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * Two soft glows (sage top right, sand bottom left) over forest green. The design draws them as
 * blurred circles; radial gradients give the same look without a native blur.
 */
function Glows() {
  return (
    // The wrapper pins the glows to the header's edges; Svg ignores `inset` on iOS and would sit
    // inside the padding, showing a hard edge.
    <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 top-0">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow-sage" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={THEME.sage} stopOpacity={0.75} />
            <Stop offset="1" stopColor={THEME.sage} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glow-sand" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={THEME.accent} stopOpacity={0.35} />
            <Stop offset="1" stopColor={THEME.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="88%" cy="0" r="170" fill="url(#glow-sage)" />
        <Circle cx="10%" cy="100%" r="140" fill="url(#glow-sand)" />
      </Svg>
    </View>
  );
}

type HeroHeaderProps = ViewProps & {
  children: ReactNode;
  /**
   * Pad for the status bar. Off when the parent already insets the content (iOS native tabs adjust
   * the first scroll view's insets themselves).
   */
  topInset?: boolean;
  /** Extra space under the content, e.g. for the tall login header. */
  className?: string;
};

/**
 * The dark green header at the top of every screen in the design, with a 16 px rounded bottom.
 * Handles the status bar inset itself; put a HeaderBar, a title and any controls inside.
 */
export function HeroHeader({
  children,
  className,
  style,
  topInset = true,
  ...props
}: HeroHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={cn('overflow-hidden rounded-b-2xl bg-primary px-5 pb-5', className)}
      style={[{ paddingTop: (topInset ? insets.top : 0) + 12 }, style]}
      {...props}
    >
      <Glows />
      <View className="gap-3">{children}</View>
    </View>
  );
}

/** A header row: optional left action, a title that takes the free space, optional right action. */
export function HeaderBar({
  left,
  title,
  right,
}: {
  left?: ReactNode;
  title?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-3">
      {left}
      <View className="min-w-0 flex-1">{title}</View>
      {right}
    </View>
  );
}
