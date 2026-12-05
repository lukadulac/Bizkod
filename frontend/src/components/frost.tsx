import { BlurView } from 'expo-blur';
import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * Glass comes in two kinds. Cards in a scrolling page use `bg-glass` and a soft shadow: nothing
 * but the page glows sits under them, so a real blur would look the same and cost a native blur
 * view per card. Frost is the real frosted glass for a surface floating over moving content (map panels, the tab bar, the
 * service sheet). Put it first inside a parent with a radius and `overflow-hidden`; it fills the
 * parent and lets taps through. Android blurs nothing without a blur target and shows the
 * translucent wash alone.
 */
export function Frost({
  intensity = 45,
  className = 'bg-glass-wash',
}: {
  intensity?: number;
  /** The wash over the blur, which keeps text readable over busy maps and photos. */
  className?: string;
}) {
  return (
    <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 top-0">
      <BlurView
        intensity={intensity}
        tint="light"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <View className={cn('absolute bottom-0 left-0 right-0 top-0', className)} />
    </View>
  );
}

/**
 * Soft sage and sand glows behind a page's content, so its glass cards have something to show
 * through. Sits behind the content of `Screen`.
 */
export function PageGlows() {
  return (
    <View
      aria-hidden
      pointerEvents="none"
      className="absolute left-0 right-0 top-0"
      style={{ height: 1100 }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="page-sage" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={THEME.sage} stopOpacity={0.32} />
            <Stop offset="1" stopColor={THEME.sage} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="page-sand" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#D9B98C" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#D9B98C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="95%" cy="140" r="240" fill="url(#page-sage)" />
        <Circle cx="0%" cy="560" r="260" fill="url(#page-sand)" />
        <Circle cx="100%" cy="960" r="230" fill="url(#page-sage)" />
      </Svg>
    </View>
  );
}
