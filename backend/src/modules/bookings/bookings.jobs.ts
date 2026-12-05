import type { Job } from '../../app-context.js';

/**
 * `pending` past respond_by and `payment_failed` past pay_by → `expired` (canceled_by stays null).
 * Conditional updates: a booking accepted or paid in the meantime is left alone, and an accept whose
 * charge lands after expiry is refunded by the bookings service.
 */
export const expireBookings: Job = async ({ prisma, clock }) => {
  const now = clock.now();
  const [unanswered, unpaid] = await prisma.$transaction([
    prisma.booking.updateMany({ where: { status: 'pending', respondBy: { lte: now } }, data: { status: 'expired', expiredAt: now } }),
    prisma.booking.updateMany({ where: { status: 'payment_failed', payBy: { lte: now } }, data: { status: 'expired', expiredAt: now } }),
  ]);
  return unanswered.count + unpaid.count;
};

/** `paid` with the Slot ended → `completed`. Reviews open. */
export const completeBookings: Job = async ({ prisma, clock }) => {
  const now = clock.now();
  const { count } = await prisma.booking.updateMany({
    where: { status: 'paid', slot: { endsAt: { lte: now } } },
    data: { status: 'completed', completedAt: now },
  });
  return count;
};
