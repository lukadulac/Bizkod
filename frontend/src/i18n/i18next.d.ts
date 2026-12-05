import 'i18next';

import type { resources } from './index';

// Typed keys: t('common.appName') is checked at compile time.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}
