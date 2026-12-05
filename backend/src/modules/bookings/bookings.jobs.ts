import type { Job } from '../../app-context.js';

// Called by the job runner (src/jobs/runner.ts) in a fixed order. Return the number of rows changed.
// Jobs must be idempotent: use conditional updates (updateMany ... where status = ...).

/** Spec 0002, "Jobs": `pending` past `respond_by` and `payment_failed` past `pay_by` become `expired`. No-op until ticket 15. */
export const expireBookings: Job = async (_ctx) => 0;

/** Spec 0002, "Jobs": `paid` bookings whose slot has ended become `completed`. No-op until ticket 15. */
export const completeBookings: Job = async (_ctx) => 0;
