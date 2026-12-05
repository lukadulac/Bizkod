/** @type {import('tailwindcss').Config} */
module.exports = {
  // Sve putanje koje koriste NativeWind klase.
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Dizajn tokeni (boje, fontovi) dolaze ovde kad se definiše vizuelni identitet.
    },
  },
  plugins: [],
};
