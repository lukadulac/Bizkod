import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

export type SceneKind = 'night' | 'food' | 'walk';

/**
 * The flat illustrations the design uses in place of photos (city at night, dinner table,
 * park walk). Fills its parent; crop with the parent's size and overflow-hidden.
 */
export function SceneArt({ kind }: { kind: SceneKind }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 350 160"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      {kind === 'night' ? <Night /> : kind === 'food' ? <Food /> : <Walk />}
    </Svg>
  );
}

function Night() {
  return (
    <>
      <Rect width="350" height="160" fill="#1E2A24" />
      <Circle cx="280" cy="42" r="16" fill="#F3E6C4" />
      <Circle cx="288" cy="36" r="14" fill="#1E2A24" />
      <G fill="#F3E6C4" opacity={0.7}>
        <Circle cx="40" cy="30" r="1.5" />
        <Circle cx="96" cy="18" r="1.2" />
        <Circle cx="160" cy="40" r="1.4" />
        <Circle cx="220" cy="22" r="1.2" />
        <Circle cx="320" cy="80" r="1.2" />
      </G>
      <Path
        d="M0 160 L0 104 L30 104 L30 84 L56 84 L56 112 L84 112 L84 70 L92 58 L100 70 L100 116 L132 116 L132 92 L160 92 L160 120 L196 120 L196 78 L224 78 L224 112 L256 112 L256 96 L290 96 L290 118 L350 118 L350 160 Z"
        fill="#2E3A2F"
      />
      <G fill="#F6C46A">
        {[
          [38, 94],
          [46, 104],
          [90, 80],
          [90, 96],
          [142, 102],
          [206, 88],
          [214, 100],
          [266, 104],
        ].map(([x, y]) => (
          <Rect key={`${x}-${y}`} x={x} y={y} width="4" height="5" />
        ))}
      </G>
      <Rect y="140" width="350" height="20" fill="#6B7F5B" opacity={0.5} />
    </>
  );
}

function Food() {
  return (
    <>
      <Rect width="350" height="160" fill="#8A5A3B" />
      <Rect y="96" width="350" height="64" fill="#5E3E2A" />
      <Path d="M0 22 Q87 52 175 26 T350 24" fill="none" stroke="#3A2A1E" strokeWidth={1.5} />
      <G fill="#FFD98E">
        {[
          [20, 27],
          [62, 38],
          [106, 40],
          [150, 31],
          [196, 28],
          [240, 35],
          [284, 30],
          [328, 25],
        ].map(([cx, cy]) => (
          <Circle key={cx} cx={cx} cy={cy} r="4" />
        ))}
      </G>
      <Ellipse cx="120" cy="112" rx="44" ry="12" fill="#F3EEE3" />
      <Ellipse cx="120" cy="110" rx="26" ry="7" fill="#D9C9B2" />
      <Ellipse cx="238" cy="118" rx="38" ry="10" fill="#F3EEE3" />
      <Ellipse cx="238" cy="116" rx="22" ry="6" fill="#C96F4F" opacity={0.6} />
      <Rect x="178" y="74" width="10" height="34" rx="3" fill="#F3EEE3" opacity={0.85} />
    </>
  );
}

function Walk() {
  return (
    <>
      <Rect width="350" height="160" fill="#B9C8A6" />
      <Rect y="90" width="350" height="70" fill="#8FA27A" />
      <Path
        d="M150 160 C170 130 200 118 190 96 C184 84 200 80 214 90"
        fill="none"
        stroke="#F3EEE3"
        strokeWidth={16}
        strokeLinecap="round"
      />
      <G fill="#4F6343">
        <Circle cx="50" cy="78" r="26" />
        <Circle cx="86" cy="86" r="20" />
        <Circle cx="280" cy="74" r="28" />
        <Circle cx="318" cy="88" r="18" />
      </G>
      <G fill="#3B4A3A">
        <Rect x="48" y="96" width="4" height="22" />
        <Rect x="278" y="96" width="4" height="22" />
      </G>
      <Circle cx="70" cy="30" r="14" fill="#F3EEE3" opacity={0.8} />
    </>
  );
}
