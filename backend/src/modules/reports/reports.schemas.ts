import { z } from 'zod';

const TARGETS = ['targetUserId', 'targetServiceId', 'targetReviewId', 'targetBookingId'] as const;

/** No-shows are reported through POST /bookings/:id/no-show, which also changes the booking. */
export const createReportSchema = z
  .object({
    reason: z.enum(['inappropriate_content', 'safety', 'fraud', 'other']),
    details: z.string().trim().max(2000).optional(),
    targetUserId: z.uuid().optional(),
    targetServiceId: z.uuid().optional(),
    targetReviewId: z.uuid().optional(),
    targetBookingId: z.uuid().optional(),
  })
  .refine((r) => TARGETS.filter((t) => r[t] !== undefined).length === 1, {
    message: 'Give exactly one target: targetUserId, targetServiceId, targetReviewId or targetBookingId.',
    path: ['target'],
  });
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const adminReportsQuery = z.object({ status: z.enum(['open', 'resolved', 'dismissed']).default('open') });

export const resolveReportSchema = z.object({
  adminNote: z.string().trim().min(1).max(2000),
  /** For a booking target: refund the Tourist (cancels the booking first if it is still live). */
  refund: z.boolean().default(false),
});
export const dismissReportSchema = z.object({ adminNote: z.string().trim().min(1).max(2000) });
