import Svg, { Circle, G, Path } from 'react-native-svg';

/** The messaging apps' own colours, for their icons and buttons. */
export const BRAND = {
  whatsapp: '#25D366',
  viber: '#7360F2',
} as const;

// Handset (Lucide "phone", ISC), drawn inside the speech bubbles below.
const HANDSET =
  'M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384';

type BrandIconProps = {
  size?: number;
  /** Draw the white glyph alone, for use on a button already in the brand colour. */
  bare?: boolean;
};

/** WhatsApp: a round speech bubble with a handset, on a green disc. */
export function WhatsAppIcon({ size = 24, bare = false }: BrandIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {bare ? null : <Circle cx={12} cy={12} r={12} fill={BRAND.whatsapp} />}
      <G transform={bare ? undefined : 'translate(3.6 3.6) scale(0.7)'}>
        <Path
          d="M12 3a9 9 0 0 0-7.79 13.5L3 21l4.62-1.17A9 9 0 1 0 12 3z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.9}
          strokeLinejoin="round"
        />
        <G transform="translate(7.3 7.3) scale(0.4)">
          <Path
            d={HANDSET}
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </G>
      </G>
    </Svg>
  );
}

/** Viber: a rounded speech bubble with a handset and signal arcs, on a purple disc. */
export function ViberIcon({ size = 24, bare = false }: BrandIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {bare ? null : <Circle cx={12} cy={12} r={12} fill={BRAND.viber} />}
      <G transform={bare ? undefined : 'translate(3.6 3.6) scale(0.7)'}>
        <Path
          d="M12 2.5c5.2 0 8.5 2.3 8.5 7.6S17.2 17.7 12 17.7h-1.6L7.5 21v-3.9C4.6 16 3.5 13.6 3.5 10.1 3.5 4.8 6.8 2.5 12 2.5z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.9}
          strokeLinejoin="round"
        />
        <G transform="translate(7 5.6) scale(0.36)">
          <Path
            d={HANDSET}
            fill="#FFFFFF"
            stroke="#FFFFFF"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </G>
        <Path
          d="M12.6 5.6a3.4 3.4 0 0 1 3.4 3.4M12.6 7.6a1.4 1.4 0 0 1 1.4 1.4"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </G>
    </Svg>
  );
}
