import { z } from 'zod';
import { e164, listParam, pageParams } from '../../lib/http.js';

export const reserveSchema = z.object({
  slotId: z.uuid(),
  guestsCount: z.number().int().min(1).max(50),
  /** Optional: defaults to the phone on the Tourist's profile (every Tourist has one). */
  touristPhone: e164.optional(),
  paymentMethodId: z.uuid(),
});
export type ReserveInput = z.infer<typeof reserveSchema>;

const STATUSES = ['pending', 'payment_failed', 'paid', 'declined', 'expired', 'canceled', 'completed', 'no_show'] as const;

export const listBookingsQuery = z.object({
  role: z.enum(['tourist', 'guide']).optional(),
  status: listParam(z.enum(STATUSES)),
  ...pageParams,
});

export const payBookingSchema = z.object({ paymentMethodId: z.uuid().optional() });
export const cancelBookingSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const noShowSchema = z.object({ details: z.string().trim().max(2000).optional() });
