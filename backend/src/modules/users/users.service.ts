import type { AppContext } from '../../app-context.js';
import { Errors } from '../../lib/errors.js';
import { createBookingsService } from '../bookings/bookings.service.js';
import { createSubscriptionsService } from '../subscriptions/subscriptions.service.js';

const REASON = 'The account was deactivated by an Admin.';

export function createUsersService(ctx: AppContext) {
  const { prisma, clock } = ctx;
  const bookings = createBookingsService(ctx);
  const subscriptions = createSubscriptionsService(ctx);

  return {
    async adminList(query?: string) {
      const users = await prisma.user.findMany({
        where: query
          ? { OR: [{ email: { contains: query, mode: 'insensitive' } }, { firstName: { contains: query, mode: 'insensitive' } }, { lastName: { contains: query, mode: 'insensitive' } }] }
          : {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, email: true, firstName: true, lastName: true, role: true, createdAt: true, deactivatedAt: true },
      });
      return users;
    },

    /**
     * Deactivates a User (spec 0002, "Reports and admin"): logged out (refresh tokens deleted; the
     * access token expires within its TTL), Services archived and subscriptions canceled, and future
     * live Bookings on either side canceled by the Admin with full refunds. History stays.
     */
    async deactivate(userId: string) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw Errors.notFound();
      if (user.role === 'admin') throw Errors.invalidState('An Admin cannot be deactivated here.');
      const now = clock.now();

      await prisma.$transaction(async (tx) => {
        const { count } = await tx.user.updateMany({ where: { id: userId, deactivatedAt: null }, data: { deactivatedAt: now } });
        if (count !== 1) throw Errors.invalidState('This user is already deactivated.');
        await tx.refreshToken.deleteMany({ where: { userId } });
        if (user.role === 'guide') await subscriptions.archiveAllForGuide(tx, userId);
      });

      const future = await prisma.booking.findMany({
        where: {
          OR: [{ touristId: userId }, { guideId: userId }],
          status: { in: ['pending', 'payment_failed', 'paid'] },
          slot: { startsAt: { gt: now } },
        },
        select: { id: true },
      });
      for (const b of future) await bookings.cancelAsAdmin(b.id, { refund: true, reason: REASON });

      return { userId, deactivatedAt: now, canceledBookings: future.length };
    },
  };
}
