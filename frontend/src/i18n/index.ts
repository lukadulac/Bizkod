import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';

export const resources = {
  en: { translation: en },
} as const;

export type SupportedLanguage = keyof typeof resources;
export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/** Jezik uređaja ako ga podržavamo, inače engleski. Novi jezik = novi JSON + unos u `resources`. */
function detectLanguage(): SupportedLanguage {
  const code = getLocales()[0]?.languageCode;
  return code && code in resources ? (code as SupportedLanguage) : DEFAULT_LANGUAGE;
}

void i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false }, // React već escape-uje
  returnNull: false,
});

export default i18n;
