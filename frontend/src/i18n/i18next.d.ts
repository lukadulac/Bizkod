import 'i18next';

import type { resources } from './index';

// Tipizirani ključevi: t('common.appName') se proverava pri kompajliranju.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}
