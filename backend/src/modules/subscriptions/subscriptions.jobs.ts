import type { Job } from '../../app-context.js';

// Called by the job runner (src/jobs/runner.ts) in a fixed order. Return the number of rows changed.
// Jobs must be idempotent: use conditional updates (updateMany ... where status = ...).

/** Spec 0002, "Jobs": renewals, retries, expiry and cancellation at period end. No-op until ticket 11. */
export const renewSubscriptions: Job = async (_ctx) => 0;
