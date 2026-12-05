import type { Job } from '../../app-context.js';

// Called by the job runner (src/jobs/runner.ts) in a fixed order. Return the number of rows changed.
// Jobs must be idempotent: use conditional updates (updateMany ... where status = ...).

/** Spec 0002, "Jobs": deletes `pending` files older than PENDING_FILE_TTL_HOURS (storage object and row). No-op until ticket 05. */
export const cleanupPendingFiles: Job = async (_ctx) => 0;
