/**
 * Work outside the request (e.g. sending email), so response time/outcome does not depend on it.
 * `drain()` waits for all started jobs (graceful shutdown, tests).
 * Deliberate simplification: in-process; for production → a job queue (e.g. pg-boss/BullMQ).
 */
export interface BackgroundTasks {
  run(name: string, task: () => Promise<void>): void;
  drain(): Promise<void>;
}

export function createBackgroundTasks(): BackgroundTasks {
  const pending = new Set<Promise<void>>();
  return {
    run(name, task) {
      const promise: Promise<void> = Promise.resolve()
        .then(task)
        .catch((err: unknown) => {
          console.error(`[background:${name}] failed:`, err instanceof Error ? err.message : err);
        })
        .finally(() => pending.delete(promise));
      pending.add(promise);
    },
    async drain() {
      while (pending.size > 0) await Promise.all([...pending]);
    },
  };
}
