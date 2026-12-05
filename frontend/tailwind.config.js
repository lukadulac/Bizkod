const { hairlineWidth } = require('nativewind/theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  // All paths that use NativeWind classes.
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Semantic colors from the CSS variables in src/global.css (React Native Reusables convention).
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        control: 'hsl(var(--control))',
        sage: 'hsl(var(--sage))',
        positive: 'hsl(var(--positive))',
        placeholder: 'hsl(var(--placeholder))',
        ink: 'hsl(var(--ink))',
        // Glass surfaces: near-white cards (DEFAULT), the bright edge of floating glass, and the
        // wash over a real blur (Frost).
        glass: {
          DEFAULT: 'hsl(var(--glass) / 0.88)',
          edge: 'hsl(var(--glass) / 0.8)',
          wash: 'hsl(var(--glass) / 0.45)',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        // Named radii from the design.
        tile: '12px', // icon tiles, chips
        icon: '14px', // 44 px icon buttons
        field: '15px', // inputs, outline buttons
        button: '18px', // primary CTA, list cards
        card: '20px', // cards, grouped lists, photos
        sheet: '24px', // tab bar, sheets
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
      // Loaded in src/app/_layout.tsx. Each weight is its own family on native, so use these
      // (font-sans-semibold) instead of font-semibold with a custom font.
      fontFamily: {
        sans: ['Inter_400Regular'],
        'sans-medium': ['Inter_500Medium'],
        'sans-semibold': ['Inter_600SemiBold'],
        display: ['SpaceGrotesk_600SemiBold'],
        'display-medium': ['SpaceGrotesk_500Medium'],
        'display-bold': ['SpaceGrotesk_700Bold'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  future: {
    hoverOnlyWhenSupported: true,
  },
  plugins: [require('tailwindcss-animate')],
};
