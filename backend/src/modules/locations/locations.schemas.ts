import { z } from 'zod';
import { isValidTimeZone } from '../../lib/timezone.js';

const timezone = z.string().trim().refine(isValidTimeZone, 'Unknown IANA time zone, e.g. "Europe/Madrid".');

export const listCitiesQuery = z.object({
  query: z.string().trim().max(100).optional(),
  countryCode: z.string().trim().length(2).toUpperCase().optional(),
});

export const proposeCitySchema = z.object({
  countryCode: z.string().trim().length(2).toUpperCase(),
  name: z.string().trim().min(1).max(100),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type ProposeCityInput = z.infer<typeof proposeCitySchema>;

export const adminCitiesQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'merged']).default('pending'),
});

export const approveCitySchema = z.object({ timezone: timezone.optional() });
export const mergeCitySchema = z.object({ targetCityId: z.uuid() });
