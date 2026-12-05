import type { AppContext } from '../../app-context.js';
import type { Booking, Prisma } from '../../generated/prisma/client.js';
import type { BookingStatus, Role } from '../../generated/prisma/enums.js';
import { addTime } from '../../lib/clock.js';
import { violatedConstraint } from '../../lib/db-errors.js';
import { Errors } from '../../lib/errors.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';
import { createPaymentsService, isCardExpired } from '../payments/payments.service.js';
import { SLOT_HOLDING_STATUSES } from '../services/slots.service.js';
import { BOOKING_INCLUDE, bookingView, successfulPayment, type BookingRole, type BookingRow } from './booking-view.js';
import type { ReserveInput } from './bookings.schemas.js';

export interface Viewer {
  id: string;
  role: Role;
}

const earliest = (a: Date, b: Date) => (a < b ? a : b);
const CANCELABLE: BookingStatus[] = ['pending', 'payment_failed', 'paid'];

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

  /** The booking, if the caller has `role` in it; anyone else gets 404. */
  async function asParticipant(id: string, viewer: Viewer, role?: 'tourist' | 'guide') {
    const booking = await load(id);
    const actual = roleIn(booking, viewer);
    if (role && actual !== role) throw Errors.notFound();
    return { booking, role: actual as 'tourist' | 'guide' };
  }

  /**
   * One charge attempt for the booking's total with key `booking:<id>:attempt:<n>`. A removed or
   * expired card fails without calling the provider.
   */
  async function charge(b: Booking, paymentMethodId: string) {
    const card = await prisma.paymentMethod.findUniqueOrThrow({ where: { id: paymentMethodId } });
    if (card.detachedAt || isCardExpired(card, clock.now())) return { ok: false as const, failureCode: 'card_unusable' };
    const attempt = (await prisma.payment.count({ where: { bookingId: b.id } })) + 1;
    return payments.chargeOnce({
      payerId: b.touristId,
      paymentMethodId,
      amount: b.totalAmount,
      currency: b.currency,
      purpose: 'booking',
      bookingId: b.id,
      idempotencyKey: `booking:${b.id}:attempt:${attempt}`,
    });
  }

  /**
   * Moves a booking to `paid` after a successful charge, if it is still in `from`. If it changed
   * meanwhile (canceled, expired), the money goes back at once.
   */
  async function markPaid(b: Booking, from: BookingStatus, paymentId: string) {
    const { count } = await prisma.booking.updateMany({ where: { id: b.id, status: from }, data: { status: 'paid', paidAt: clock.now() } });
    if (count === 1) return;
    await payments.refundPayment({ paymentId, initiatedBy: 'system', reason: 'Booking changed during payment' });
    throw Errors.invalidState('The booking changed while it was being paid; the payment was refunded.');
  }

  /**
   * Cancels from `pending`, `payment_failed` or `paid` (conditional, so a booking changed meanwhile
   * is refused), then refunds the paid charge if asked. The Slot is free again.
   */
  async function cancel(b: BookingRow, by: 'tourist' | 'guide' | 'admin', { refund, reason }: { refund: boolean; reason?: string }) {
    if (!CANCELABLE.includes(b.status)) throw Errors.invalidState('This booking can no longer be canceled.');
    const { count } = await prisma.booking.updateMany({
      where: { id: b.id, status: b.status },
      data: { status: 'canceled', canceledAt: clock.now(), canceledBy: by, cancelReason: reason ?? null },
    });
    if (count !== 1) throw Errors.invalidState('The booking changed; reload it and try again.');
    const payment = b.status === 'paid' ? successfulPayment(b) : null;
    if (refund && payment) await payments.refundPayment({ paymentId: payment.id, initiatedBy: by, reason });
    return { refunded: Boolean(refund && payment) };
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

      // The app no longer asks: the booking takes the phone saved on the Tourist's profile.
      const touristPhone =
        input.touristPhone ?? (await prisma.profile.findUnique({ where: { userId: touristId }, select: { phone: true } }))?.phone;
      if (!touristPhone) throw Errors.validation({ touristPhone: ['Add a phone number to your profile first.'] });

      // One price per Booking, whatever the number of guests.
      const totalAmount = service.priceAmount;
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
            touristPhone,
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
        bookings: rows.map((b) => bookingView(b, role, now, config, { list: true })),
      };
    },

    /**
     * The Guide accepts, which charges the Tourist's card at once (spec 0002, "Accept"). A failed
     * charge leaves the booking `payment_failed` with a pay-by deadline; the response says why.
     */
    async accept(id: string, viewer: Viewer) {
      const { booking } = await asParticipant(id, viewer, 'guide');
      if (booking.status !== 'pending') throw Errors.invalidState('Only a pending request can be accepted.');
      const now = clock.now();
      if (now >= booking.respondBy) throw Errors.deadlinePassed('The time to answer this request has passed.');
      const { count } = await prisma.booking.updateMany({ where: { id, status: 'pending', acceptedAt: null }, data: { acceptedAt: now } });
      if (count !== 1) throw Errors.invalidState('This request is already being answered.');

      const result = await charge(booking, booking.paymentMethodId);
      if (result.ok) {
        await markPaid(booking, 'pending', result.payment.id);
      } else {
        await prisma.booking.updateMany({
          where: { id, status: 'pending' },
          data: { status: 'payment_failed', payBy: earliest(addTime(now, { hours: config.bookingPayRetryHours }), booking.slot.startsAt) },
        });
      }
      return {
        booking: await view(await load(id), 'guide'),
        payment: { ok: result.ok, failureCode: result.ok ? null : result.failureCode },
      };
    },

    /** The Slot is free again. */
    async decline(id: string, viewer: Viewer) {
      await asParticipant(id, viewer, 'guide');
      const { count } = await prisma.booking.updateMany({ where: { id, status: 'pending', acceptedAt: null }, data: { status: 'declined', declinedAt: clock.now() } });
      if (count !== 1) throw Errors.invalidState('Only a pending request can be declined.');
      return view(await load(id), 'guide');
    },

    /** The Tourist retries a failed payment before pay_by, optionally with another card. */
    async pay(id: string, viewer: Viewer, paymentMethodId?: string) {
      const { booking } = await asParticipant(id, viewer, 'tourist');
      if (booking.status !== 'payment_failed') throw Errors.invalidState('Only a booking whose payment failed can be paid.');
      if (booking.payBy && clock.now() >= booking.payBy) throw Errors.deadlinePassed('The time to pay for this booking has passed.');
      const cardId = paymentMethodId ?? booking.paymentMethodId;
      await payments.assertUsableCard(booking.touristId, cardId);
      if (cardId !== booking.paymentMethodId) {
        await prisma.booking.updateMany({ where: { id, status: 'payment_failed' }, data: { paymentMethodId: cardId } });
      }
      const result = await charge(booking, cardId);
      if (!result.ok) throw Errors.paymentFailed(result.failureCode ?? 'unknown');
      await markPaid(booking, 'payment_failed', result.payment.id);
      return view(await load(id), 'tourist');
    },

    /**
     * Refund table (spec 0002, "Cancel"): nothing charged before payment; a paid booking is refunded
     * in full when the Guide cancels, or when the Tourist cancels at least FREE_CANCELLATION_HOURS before.
     */
    async cancelAsParticipant(id: string, viewer: Viewer, reason?: string) {
      const { booking, role } = await asParticipant(id, viewer);
      const hoursLeft = (booking.slot.startsAt.getTime() - clock.now().getTime()) / 3_600_000;
      const refund = role === 'guide' || hoursLeft >= config.freeCancellationHours;
      const { refunded } = await cancel(booking, role, { refund, reason });
      return { booking: await view(await load(id), role), refunded };
    },

    /** Admin cancellation (user deactivation, reports): the Admin chooses whether a paid booking is refunded. */
    async cancelAsAdmin(id: string, { refund, reason }: { refund: boolean; reason?: string }) {
      return cancel(await load(id), 'admin', { refund, reason });
    },

    /** Refunds a booking's successful payment without changing its status (resolved no-show report). */
    async refundBooking(id: string, initiatedBy: 'admin' | 'system', reason?: string) {
      const payment = successfulPayment(await load(id));
      if (!payment || payment.status !== 'succeeded') return null;
      return payments.refundPayment({ paymentId: payment.id, initiatedBy, reason });
    },

    /** Per booking with a successful payment: total − platform fee, or 0 once refunded; plus the total. */
    async earnings(guideId: string) {
      const rows = await prisma.booking.findMany({
        where: { guideId, payments: { some: { status: { in: ['succeeded', 'refunded'] } } } },
        include: { service: { select: { id: true, title: true } }, slot: true, payments: { where: { status: { in: ['succeeded', 'refunded'] } } } },
        orderBy: { paidAt: 'desc' },
      });
      const bookings = rows.map((b) => {
        const refunded = b.payments.every((p) => p.status === 'refunded');
        const netAmount = refunded ? 0 : b.totalAmount - b.platformFeeAmount;
        return {
          bookingId: b.id,
          status: b.status,
          service: b.service,
          slotStartsAt: b.slot.startsAt,
          paidAt: b.paidAt,
          totalAmount: b.totalAmount,
          platformFeeAmount: b.platformFeeAmount,
          refunded,
          netAmount,
          currency: b.currency,
        };
      });
      return { currency: 'EUR', totalNetAmount: bookings.reduce((sum, b) => sum + b.netAmount, 0), bookings };
    },

    /**
     * Either participant reports that a completed meeting didn't happen, within NO_SHOW_REPORT_HOURS
     * after the end: the booking becomes `no_show` (reviews blocked) and a report goes to the Admin.
     */
    async reportNoShow(id: string, viewer: Viewer, details?: string) {
      const { booking, role } = await asParticipant(id, viewer);
      if (booking.status !== 'completed') throw Errors.invalidState('Only a completed booking can be reported as a no-show.');
      const now = clock.now();
      if (now >= addTime(booking.slot.endsAt, { hours: config.noShowReportHours })) throw Errors.deadlinePassed('The time to report a no-show has passed.');
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.booking.updateMany({ where: { id, status: 'completed' }, data: { status: 'no_show', noShowAt: now } });
        if (count !== 1) throw Errors.invalidState('The booking changed; reload it and try again.');
        await tx.report.create({ data: { reporterId: viewer.id, reason: 'no_show', details: details ?? null, targetBookingId: id, createdAt: now } });
      });
      return view(await load(id), role);
    },

    async get(id: string, viewer: Viewer) {
      const booking = await load(id);
      return view(booking, roleIn(booking, viewer, { allowAdmin: true }));
    },
  };
}

export type BookingsService = ReturnType<typeof createBookingsService>;
