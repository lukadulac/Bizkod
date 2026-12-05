import { z } from 'zod';
import { listParam, pageParams } from '../../lib/http.js';

/** Start times one add-slots request may carry (each repeated `repeatWeeks` times). */
const MAX_STARTS_PER_REQUEST = 24;

const uuidList = (min: number, max: number) =>
  z
    .array(z.uuid())
    .min(min)
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate ids.');

/** Field rules: spec 0002, "Services" (create / edit table). */
const serviceFields = {
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(20).max(5000),
  /** Cents per Booking (any number of guests), €1–€1000. */
  priceAmount: z.number().int().min(100).max(100_000),
  durationMinutes: z.number().int().min(15).max(1440),
  maxGuests: z.number().int().min(1).max(50),
  meetingPoint: z.string().trim().min(3).max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  cityId: z.uuid(),
  categoryIds: uuidList(1, 5),
  photoFileIds: uuidList(0, 10),
};

export const createServiceSchema = z.object({ ...serviceFields, photoFileIds: serviceFields.photoFileIds.default([]) });
export type CreateServiceInput = z.infer<typeof createServiceSchema>;

export const updateServiceSchema = z.object(serviceFields).partial();
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;

export const addSlotsSchema = z.object({
  /** One start, or several (e.g. 10:00, 14:00 and 18:00 on one day), all created together. */
  startsAt: z
    .union([z.coerce.date(), z.array(z.coerce.date()).min(1).max(MAX_STARTS_PER_REQUEST)])
    .transform((v) => (Array.isArray(v) ? v : [v]))
    .refine((starts) => new Set(starts.map((d) => d.getTime())).size === starts.length, 'Duplicate start times.'),
  /** How many weekly occurrences to create, the first one included (1 = just this one). */
  repeatWeeks: z.number().int().min(1).max(12).default(1),
});
export type AddSlotsInput = z.infer<typeof addSlotsSchema>;

export const slotsQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  /** `manage`: the owner's calendar (every live future Slot, with its booking state). */
  view: z.enum(['free', 'manage']).default('free'),
});

export const searchQuery = z
  .object({
    cityId: z.uuid(),
    categoryIds: listParam(z.uuid()),
    date: z.iso.date().optional(),
    guests: z.coerce.number().int().min(1).max(50).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    north: z.coerce.number().min(-90).max(90).optional(),
    south: z.coerce.number().min(-90).max(90).optional(),
    east: z.coerce.number().min(-180).max(180).optional(),
    west: z.coerce.number().min(-180).max(180).optional(),
    sort: z.enum(['rating', 'price', 'soonest']).default('rating'),
    ...pageParams,
  })
  .refine((q) => [q.north, q.south, q.east, q.west].every((v) => v === undefined) || [q.north, q.south, q.east, q.west].every((v) => v !== undefined), {
    message: 'Give all four map bounds (north, south, east, west) or none.',
    path: ['north'],
  });
export type SearchQuery = z.infer<typeof searchQuery>;

export const guidesQuery = z.object({
  cityId: z.uuid(),
  language: z.string().trim().toLowerCase().regex(/^[a-z]{2}$/).optional(),
  categoryId: z.uuid().optional(),
  sort: z.enum(['rating']).default('rating'),
  ...pageParams,
});
export type GuidesQuery = z.infer<typeof guidesQuery>;
