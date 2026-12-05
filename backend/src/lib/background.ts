/**
 * Poslovi van request-a (npr. slanje emaila), da vreme/ishod odgovora ne zavisi od njih.
 * `drain()` čeka sve započete poslove (graceful shutdown, testovi).
 * Svesno pojednostavljenje: in-process; za produkciju → red poslova (npr. pg-boss/BullMQ).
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
