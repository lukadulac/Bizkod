import { z } from 'zod';
import { e164 } from '../../lib/http.js';

export const updateProfileSchema = z.object({
  bio: z.string().trim().max(1000).nullable().optional(),
  /** ISO 639-1 codes, e.g. ["en", "es"]. */
  languages: z
    .array(z.string().trim().toLowerCase().regex(/^[a-z]{2}$/, 'Use ISO 639-1 codes, e.g. "en".'))
    .max(10)
    .transform((l) => [...new Set(l)])
    .optional(),
  homeCountryId: z.uuid().nullable().optional(),
  avatarFileId: z.uuid().nullable().optional(),
  phone: e164.nullable().optional(),
  hasWhatsapp: z.boolean().optional(),
  hasViber: z.boolean().optional(),
  contactHours: z.string().trim().max(200).nullable().optional(),
  /** Replaces the user's favorite categories, most important first. [] clears them. */
  favoriteCategoryIds: z
    .array(z.uuid())
    .max(10)
    .transform((ids) => [...new Set(ids)])
    .optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
