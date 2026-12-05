/**
 * Source of "now" for business time (deadlines, periods, review windows). Injected through the
 * AppContext so tests can move time. Marketplace code never calls `Date.now()` or `new Date()` for
 * business time; auth keeps using real time for tokens.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};

/** Fixed start of the fake clock: a Monday morning, far enough ahead that seeded slots never clash. */
export const FAKE_CLOCK_START = new Date('2030-03-04T09:00:00.000Z');

const UNIT_MS = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 } as const;

/** For tests: time stands still until you `set` or `advance` it. */
export class FakeClock implements Clock {
  private current: number;

  constructor(start: Date = FAKE_CLOCK_START) {
    this.current = start.getTime();
  }

  now(): Date {
    return new Date(this.current);
  }

  set(date: Date): void {
    this.current = date.getTime();
  }

  /** `advance({ hours: 25 })`, `advance({ days: 3, minutes: 1 })`, or milliseconds. */
  advance(by: number | Partial<Record<keyof typeof UNIT_MS, number>>): Date {
    const ms =
      typeof by === 'number'
        ? by
        : Object.entries(by).reduce((sum, [unit, n]) => sum + (n ?? 0) * UNIT_MS[unit as keyof typeof UNIT_MS], 0);
    this.current += ms;
    return this.now();
  }
}

/** `addTime(date, { hours: 24 })` without mutating `date`. */
export function addTime(date: Date, by: Partial<Record<keyof typeof UNIT_MS, number>>): Date {
  const clock = new FakeClock(date);
  return clock.advance(by);
}
