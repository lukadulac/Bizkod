/** @type {import('tailwindcss').Config} */
module.exports = {
  // All paths that use NativeWind classes.
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Design tokens (colors, fonts) go here once the visual identity is defined.
    },
  },
  plugins: [],
};
