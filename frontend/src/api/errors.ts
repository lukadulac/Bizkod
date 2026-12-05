import { isAxiosError } from 'axios';

import type { ApiErrorBody } from './types';

export interface ApiError {
  /** Backend error code (EMAIL_TAKEN, VALIDATION_ERROR…) or NETWORK_ERROR / UNKNOWN_ERROR. */
  code: string;
  message: string;
  /** Per-field messages from a VALIDATION_ERROR, e.g. `{ email: ['Invalid email address.'] }`. */
  fields: Record<string, string>;
}

/** Turns anything an API call throws into one shape the screens can show. */
export function toApiError(err: unknown): ApiError {
  if (isAxiosError<ApiErrorBody>(err)) {
    const body = err.response?.data?.error;
    if (body?.code) {
      const fields: Record<string, string> = {};
      if (body.details && typeof body.details === 'object') {
        for (const [key, value] of Object.entries(body.details as Record<string, unknown>)) {
          if (Array.isArray(value) && typeof value[0] === 'string') fields[key] = value[0];
        }
      }
      return { code: body.code, message: body.message, fields };
    }
    if (!err.response) return { code: 'NETWORK_ERROR', message: err.message, fields: {} };
  }
  return {
    code: 'UNKNOWN_ERROR',
    message: err instanceof Error ? err.message : String(err),
    fields: {},
  };
}
