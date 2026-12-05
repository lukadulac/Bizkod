import { useTranslation } from 'react-i18next';

import type { ApiError } from '@/api/errors';

/** Readable text for an API error code; falls back to the server's own message. */
export function useErrorMessage() {
  const { t } = useTranslation();
  return (error: ApiError) => t(`errors.${error.code}`, { defaultValue: error.message });
}
