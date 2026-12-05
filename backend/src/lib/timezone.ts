/**
 * Wall-clock time in an IANA time zone, without a date library. Used for "has a free slot on this
 * local date" and for weekly repeating slots, which must keep their local time across DST changes.
 */
export interface LocalDateTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** The local wall-clock time of `date` in `timeZone`. */
export function toLocal(date: Date, timeZone: string): LocalDateTime {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    millisecond: date.getUTCMilliseconds(),
  };
}

function offsetMs(date: Date, timeZone: string): number {
  const l = toLocal(date, timeZone);
  return Date.UTC(l.year, l.month - 1, l.day, l.hour, l.minute, l.second, l.millisecond) - date.getTime();
}

/**
 * The instant at which the clock in `timeZone` shows `local`. Day overflow is allowed
 * (`day: 32` is the next month). A time skipped by a DST jump resolves to the later offset.
 */
export function fromLocal(local: Partial<LocalDateTime> & Pick<LocalDateTime, 'year' | 'month' | 'day'>, timeZone: string): Date {
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour ?? 0, local.minute ?? 0, local.second ?? 0, local.millisecond ?? 0);
  const first = asUtc - offsetMs(new Date(asUtc), timeZone);
  const second = asUtc - offsetMs(new Date(first), timeZone);
  return new Date(second);
}

/** Same local time, `days` later (keeps 18:00 at 18:00 across a DST change). */
export function addLocalDays(date: Date, days: number, timeZone: string): Date {
  const l = toLocal(date, timeZone);
  return fromLocal({ ...l, day: l.day + days }, timeZone);
}

/** [start, end) of a local calendar date "YYYY-MM-DD" in `timeZone`. */
export function localDayRange(isoDate: string, timeZone: string): { start: Date; end: Date } {
  const [year, month, day] = isoDate.split('-').map(Number) as [number, number, number];
  return { start: fromLocal({ year, month, day }, timeZone), end: fromLocal({ year, month, day: day + 1 }, timeZone) };
}

/** `date` plus whole calendar months, in UTC (Jan 31 + 1 month = Mar 3 at most; good enough for billing periods). */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}
