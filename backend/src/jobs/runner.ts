import type { AppContext, Job } from '../app-context.js';
import { completeBookings, expireBookings } from '../modules/bookings/bookings.jobs.js';
import { cleanupPendingFiles } from '../modules/files/files.jobs.js';
import { publishDueReviews } from '../modules/reviews/reviews.jobs.js';
import { renewSubscriptions } from '../modules/subscriptions/subscriptions.jobs.js';

/**
 * The five background jobs (spec 0002, "Jobs"), in the order they run. Expiring and completing
 * bookings comes first, so later jobs see up-to-date booking statuses.
 */
export const JOBS = [
  { name: 'expireBookings', run: expireBookings },
  { name: 'completeBookings', run: completeBookings },
  { name: 'renewSubscriptions', run: renewSubscriptions },
  { name: 'publishDueReviews', run: publishDueReviews },
  { name: 'cleanupPendingFiles', run: cleanupPendingFiles },
] as const satisfies readonly { name: string; run: Job }[];

export type JobName = (typeof JOBS)[number]['name'];
export type JobCounts = Record<JobName, number>;

/** Runs every job once, in order, and returns how many rows each changed. Stops at the first error. */
export async function runAllJobs(ctx: AppContext): Promise<JobCounts> {
  const counts = {} as JobCounts;
  for (const job of JOBS) {
    counts[job.name] = await job.run(ctx);
  }
  return counts;
}

export interface JobTimer {
  stop(): Promise<void>;
}

/**
 * Runs all jobs every JOBS_INTERVAL_SECONDS in the API process; 0 turns it off. A run that is still
 * going when the next tick comes is not started twice. With several server instances this would move
 * to one scheduled worker (spec 0002).
 */
export function startJobTimer(ctx: AppContext): JobTimer {
  const seconds = ctx.config.jobsIntervalSeconds;
  if (seconds === 0) return { stop: async () => {} };

  let running: Promise<void> | null = null;
  const tick = () => {
    if (running) return;
    running = runAllJobs(ctx)
      .then((counts) => {
        const changed = Object.entries(counts).filter(([, n]) => n > 0);
        if (changed.length > 0) console.info('[jobs]', Object.fromEntries(changed));
      })
      .catch((err: unknown) => console.error('[jobs] run failed:', err instanceof Error ? err.message : err))
      .finally(() => {
        running = null;
      });
  };
  const timer = setInterval(tick, seconds * 1000);
  timer.unref();

  return {
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
