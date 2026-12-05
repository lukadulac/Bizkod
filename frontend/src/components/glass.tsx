import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { cssInterop } from 'nativewind';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { Frost } from '@/components/frost';
import { cn } from '@/lib/utils';

cssInterop(GlassView, { className: 'style' });

/**
 * Real Liquid Glass needs iOS 26+ and the runtime API (some iOS 26 betas crash without the second
 * check). Evaluated once: it can't change while the app runs.
 */
const GLASS_SUPPORTED =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** True when glass should render: supported and the user hasn't turned on Reduce Transparency. */
export function useLiquidGlass() {
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    if (!GLASS_SUPPORTED) return;
    void AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency);
    const sub = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setReduceTransparency,
    );
    return () => sub.remove();
  }, []);
  return GLASS_SUPPORTED && !reduceTransparency;
}

type GlassSurfaceProps = {
  children?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** 'regular' for controls on solid color, 'clear' over photos and maps. */
  variant?: 'regular' | 'clear';
  /** Native press shimmer; use for tappable glass. */
  interactive?: boolean;
  /** Optional tint, e.g. the brand green for a dark pill over a light map. */
  tint?: string;
  /**
   * Glass appearance. Our glass sits on the dark green header and over photos, so it defaults to
   * dark (white icons stay readable); 'auto' would follow the system and turn milky on green.
   */
  colorScheme?: 'auto' | 'light' | 'dark';
  /** Classes for the translucent fallback (Android, web, older iOS, Reduce Transparency). */
  fallbackClassName?: string;
  /** Fallback is frosted (blur plus a light wash) instead of flat; for light glass over the map. */
  frost?: boolean;
};

/**
 * One glass surface for the navigation layer (header buttons, floating pills, the web tab bar).
 * Apple's guidance: glass belongs to controls that float above content, not to the content itself,
 * and its opacity should stay at 1.
 */
export function GlassSurface({
  children,
  className,
  style,
  variant = 'regular',
  interactive = false,
  tint,
  colorScheme = 'dark',
  fallbackClassName,
  frost = false,
}: GlassSurfaceProps) {
  const glass = useLiquidGlass();
  if (glass) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={interactive}
        tintColor={tint}
        colorScheme={colorScheme}
        className={cn('overflow-hidden', className)}
        style={style}
      >
        {children}
      </GlassView>
    );
  }
  return (
    <View
      className={cn(
        'overflow-hidden border border-white/40 bg-white/15',
        Platform.OS === 'web' && 'backdrop-blur-xl',
        fallbackClassName,
        className,
      )}
      style={style}
    >
      {frost ? <Frost /> : null}
      {children}
    </View>
  );
}
