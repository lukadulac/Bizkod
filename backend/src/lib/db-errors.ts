/**
 * Name of the database constraint a Prisma error violated, or undefined.
 *
 * Our hand-written constraints (CHECK, partial unique, exclusion; see docs/database.md) are not in
 * the Prisma schema, so Prisma reports them generically. The pg driver adapter keeps the Postgres
 * error in `meta.driverAdapterError.cause`: unique indexes come as `constraint.index`, the others
 * only inside the message (`... constraint "service_slots_no_overlap"`).
 *
 * Usage: `if (violatedConstraint(err) === 'bookings_one_live_per_slot') throw Errors.slotTaken();`
 */
export function violatedConstraint(err: unknown): string | undefined {
  const cause = (err as { meta?: { driverAdapterError?: { cause?: DriverCause } } } | null)?.meta?.driverAdapterError
    ?.cause;
  if (!cause) return undefined;
  if (cause.constraint && 'index' in cause.constraint && typeof cause.constraint.index === 'string') {
    return cause.constraint.index;
  }
  const message = cause.originalMessage ?? cause.message ?? '';
  return /constraint "([^"]+)"/.exec(message)?.[1];
}

interface DriverCause {
  originalMessage?: string;
  message?: string;
  constraint?: { index?: unknown } | { fields?: unknown };
}
