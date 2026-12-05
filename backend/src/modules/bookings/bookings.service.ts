import type { AppContext } from '../../app-context.js';
import type { Booking, Prisma } from '../../generated/prisma/client.js';
import type { BookingStatus, Role } from '../../generated/prisma/enums.js';
import { addTime } from '../../lib/clock.js';
import { violatedConstraint } from '../../lib/db-errors.js';
import { Errors } from '../../lib/errors.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';
import { createPaymentsService } from '../payments/payments.service.js';
import { SLOT_HOLDING_STATUSES } from '../services/slots.service.js';
import { BOOKING_INCLUDE, bookingView, type BookingRole, type BookingRow } from './booking-view.js';
import type { ReserveInput } from './bookings.schemas.js';

export interface Viewer {
  id: string;
  role: Role;
}

const earliest = (a: Date, b: Date) => (a < b ? a : b);

/** Platform fee rounded half up (spec 0002: `round(total × bps / 10000)`). */
export function platformFee(total: number, bps: number): number {
  return Math.floor((total * bps) / 10_000 + 0.5);
}

export function createBookingsService(ctx: AppContext) {
  const { prisma, clock, config } = ctx;
  const payments = createPaymentsService(ctx);

  /** The caller's role in the booking; anyone else gets 404 (Admins may read). */
  function roleIn(b: Pick<Booking, 'touristId' | 'guideId'>, viewer: Viewer, { allowAdmin = false } = {}): BookingRole {
    if (b.touristId === viewer.id) return 'tourist';
    if (b.guideId === viewer.id) return 'guide';
    if (allowAdmin && viewer.role === 'admin') return 'admin';
    throw Errors.notFound();
  }

  async function load(id: string): Promise<BookingRow> {
    const booking = await prisma.booking.findUnique({ where: { id }, include: BOOKING_INCLUDE });
    if (!booking) throw Errors.notFound();
    return booking;
  }

  /** Published guide_to_tourist reviews about a Tourist, shown to the Guide deciding on a request. */
  async function reviewsAboutTourist(touristId: string) {
    const reviews = await prisma.review.findMany({
      where: { subjectId: touristId, direction: 'guide_to_tourist', publishedAt: { not: null } },
      include: { author: { include: USER_BLOCK_INCLUDE } },
      orderBy: { publishedAt: 'desc' },
      take: 20,
    });
    return reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, publishedAt: r.publishedAt, author: userBlock(r.author) }));
  }

  async function view(b: BookingRow, role: BookingRole) {
    return bookingView(b, role, clock.now(), config, role !== 'tourist' ? { touristReviews: await reviewsAboutTourist(b.touristId) } : {});
  }

  return {
    load,
    roleIn,
    view,

    /** Reserve a free Slot. Nothing is charged until the Guide accepts (spec 0002, "Bookings"). */
    async reserve(touristId: string, input: ReserveInput) {
      const slot = await prisma.serviceSlot.findUnique({ where: { id: input.slotId }, include: { service: { include: { guide: true } } } });
      if (!slot || slot.removedAt) throw Errors.notFound();
      const { service } = slot;
      if (service.status !== 'active' || service.guide.deactivatedAt) throw Errors.notFound();
      const now = clock.now();
      if (slot.startsAt < addTime(now, { hours: config.bookingMinLeadHours })) {
        throw Errors.deadlinePassed(`Slots can be reserved up to ${config.bookingMinLeadHours} hours before they start.`);
      }
      if (input.guestsCount > service.maxGuests) throw Errors.validation({ guestsCount: [`At most ${service.maxGuests} guests.`] });
      await payments.assertUsableCard(touristId, input.paymentMethodId);
      if (await prisma.booking.count({ where: { slotId: slot.id, status: { in: SLOT_HOLDING_STATUSES } } })) throw Errors.slotTaken();

      const totalAmount = service.priceAmount * input.guestsCount;
      try {
        const booking = await prisma.booking.create({
          data: {
            serviceId: service.id,
            slotId: slot.id,
            touristId,
            guideId: service.guideId,
            paymentMethodId: input.paymentMethodId,
            status: 'pending',
            guestsCount: input.guestsCount,
            // Prices are copied: a later price change never affects this booking.
            unitPriceAmount: service.priceAmount,
            totalAmount,
            commissionBps: config.commissionBps,
            platformFeeAmount: platformFee(totalAmount, config.commissionBps),
            currency: service.currency,
            touristPhone: input.touristPhone,
            respondBy: earliest(addTime(now, { hours: config.bookingRespondHours }), slot.startsAt),
            createdAt: now,
          },
        });
        return view(await load(booking.id), 'tourist');
      } catch (err) {
        // Reserved by someone else a moment earlier (partial unique index).
        if (violatedConstraint(err) === 'bookings_one_live_per_slot') throw Errors.slotTaken();
        throw err;
      }
    },

    /** The caller's bookings as Tourist or Guide, newest first. */
    async list(viewer: Viewer, query: { role?: 'tourist' | 'guide'; status?: BookingStatus[]; limit: number; offset: number }) {
      const role = query.role ?? (viewer.role === 'guide' ? 'guide' : 'tourist');
      const where: Prisma.BookingWhereInput = {
        ...(role === 'guide' ? { guideId: viewer.id } : { touristId: viewer.id }),
        ...(query.status?.length && { status: { in: query.status } }),
      };
      const [total, rows] = await Promise.all([
        prisma.booking.count({ where }),
        prisma.booking.findMany({ where, include: BOOKING_INCLUDE, orderBy: { createdAt: 'desc' }, take: query.limit, skip: query.offset }),
      ]);
      const now = clock.now();
      return {
        total,
        bookings: rows.map((b) => bookingView(b, role, now, config)),
      };
    },

    async get(id: string, viewer: Viewer) {
      const booking = await load(id);
      return view(booking, roleIn(booking, viewer, { allowAdmin: true }));
    },
  };
}

export type BookingsService = ReturnType<typeof createBookingsService>;
