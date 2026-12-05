import { DefaultTheme, type Theme } from 'expo-router';

/**
 * The same tokens as the CSS variables in src/global.css, as hex strings, for code that can't use
 * className (navigation theme, icon colors, native props). Keep both files in sync.
 * Source: the Claude Design file "Mobilna aplikacija". The design is light only.
 */
export const THEME = {
  background: '#F8F6EE',
  foreground: '#2E3A2F',
  card: '#FFFFFF',
  primary: '#2E3A2F',
  primaryForeground: '#F8F6EE',
  secondary: '#E7EBDF',
  muted: '#EFE7DA',
  mutedForeground: '#4F5A4C',
  accent: '#D9C9B2',
  destructive: '#8A3B22',
  border: '#E8DFD0',
  input: '#DCD2C2',
  control: '#C9BBA4',
  ring: '#6B7F5B',
  sage: '#6B7F5B',
  positive: '#CFE0B8',
  placeholder: '#7A8475',
  ink: '#1E2A24',
} as const;

/** Theme for Expo Router's navigation (headers, tab bars, screen background). */
export const NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: {
    background: THEME.background,
    border: THEME.border,
    card: THEME.card,
    notification: THEME.destructive,
    primary: THEME.primary,
    text: THEME.foreground,
  },
};
