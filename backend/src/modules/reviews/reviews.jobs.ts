import type { Job } from '../../app-context.js';

// Called by the job runner (src/jobs/runner.ts) in a fixed order. Return the number of rows changed.
// Jobs must be idempotent: use conditional updates (updateMany ... where status = ...).

/** Spec 0002, "Jobs": publishes reviews whose 14-day window has closed. No-op until ticket 16. */
export const publishDueReviews: Job = async (_ctx) => 0;
