import type { AppContext } from '../../app-context.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { BookingStatus } from '../../generated/prisma/enums.js';
import { violatedConstraint } from '../../lib/db-errors.js';
import { Errors } from '../../lib/errors.js';
import { addTime } from '../../lib/clock.js';
import { addLocalDays } from '../../lib/timezone.js';
import { canSee, type Viewer } from './services.service.js';
import type { AddSlotsInput } from './services.schemas.js';

/** Bookings that hold their Slot (the partial unique index `bookings_one_live_per_slot`). */
export const SLOT_HOLDING_STATUSES: BookingStatus[] = ['pending', 'payment_failed', 'paid', 'completed', 'no_show'];
/** Bookings that stop a Guide from removing the Slot (spec 0002, "Slots"). */
const BLOCKS_REMOVAL: BookingStatus[] = ['pending', 'payment_failed', 'paid'];
const MAX_FUTURE_SLOTS = 200;
const DEFAULT_RANGE_DAYS = 90;

/**
 * A Slot is free when it isn't removed, starts at least BOOKING_MIN_LEAD_HOURS from now and no
 * live Booking holds it (spec 0002, "Slots"). Shared by the slot list, search and reservations.
 */
export function freeSlotWhere(now: Date, minLeadHours: number): Prisma.ServiceSlotWhereInput {
  return {
    removedAt: null,
    startsAt: { gte: addTime(now, { hours: minLeadHours }) },
    bookings: { none: { status: { in: SLOT_HOLDING_STATUSES } } },
  };
}

const slotView = (s: { id: string; startsAt: Date; endsAt: Date }) => ({ id: s.id, startsAt: s.startsAt, endsAt: s.endsAt });

export function createSlotsService({ prisma, clock, config }: AppContext) {
  return {
    /** Creates the Slots and their weekly repeats (same local time in the city), all or nothing. */
    async add(guideId: string, serviceId: string, input: AddSlotsInput) {
      const service = await prisma.service.findUnique({ where: { id: serviceId }, include: { city: true } });
      if (!service || service.guideId !== guideId) throw Errors.notFound();
      if (service.status === 'archived') throw Errors.invalidState('Reactivate the Service before adding slots.');
      const now = clock.now();
      if (input.startsAt.some((start) => start <= now)) throw Errors.validation({ startsAt: ['Must be in the future.'] });

      const timeZone = service.city.timezone ?? 'UTC';
      const starts = input.startsAt.flatMap((first) =>
        Array.from({ length: input.repeatWeeks }, (_, week) => addLocalDays(first, week * 7, timeZone)),
      );
      const future = await prisma.serviceSlot.count({ where: { serviceId, removedAt: null, startsAt: { gt: now } } });
      if (future + starts.length > MAX_FUTURE_SLOTS) throw Errors.limitReached(`A Service can have at most ${MAX_FUTURE_SLOTS} future slots.`);

      try {
        const slots = await prisma.serviceSlot.createManyAndReturn({
          data: starts.map((startsAt) => ({
            serviceId,
            guideId,
            startsAt,
            endsAt: addTime(startsAt, { minutes: service.durationMinutes }),
          })),
        });
        return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()).map(slotView);
      } catch (err) {
        // A Guide can't be in two places at once, across all their Services (exclusion constraint).
        if (violatedConstraint(err) === 'service_slots_no_overlap') throw Errors.slotOverlap();
        throw err;
      }
    },

    /** Sets removed_at (the row stays); refused while a live Booking holds the Slot. */
    async remove(guideId: string, slotId: string) {
      const slot = await prisma.serviceSlot.findUnique({ where: { id: slotId } });
      if (!slot || slot.guideId !== guideId) throw Errors.notFound();
      if (slot.removedAt) return;
      const booked = await prisma.booking.count({ where: { slotId, status: { in: BLOCKS_REMOVAL } } });
      if (booked > 0) throw Errors.slotHasBooking();
      await prisma.serviceSlot.updateMany({ where: { id: slotId, removedAt: null }, data: { removedAt: clock.now() } });
    },

    /**
     * Free Slots of a visible Service between `from` and `to` (default: the next 90 days).
     * `manage` (owner only): every live future Slot with the Booking holding it, for the calendar.
     */
    async list(serviceId: string, query: { from?: Date; to?: Date; view: 'free' | 'manage' }, viewer?: Viewer) {
      const service = await prisma.service.findUnique({ where: { id: serviceId }, include: { guide: { select: { deactivatedAt: true } } } });
      if (!service || !canSee(service, viewer)) throw Errors.notFound();
      const now = clock.now();
      const from = query.from && query.from > now ? query.from : now;
      const to = query.to ?? addTime(from, { days: DEFAULT_RANGE_DAYS });

      if (query.view === 'manage') {
        if (viewer?.id !== service.guideId) throw Errors.notFound();
        const slots = await prisma.serviceSlot.findMany({
          where: { serviceId, removedAt: null, startsAt: { gte: from, lt: to } },
          include: { bookings: { where: { status: { in: SLOT_HOLDING_STATUSES } }, select: { id: true, status: true, guestsCount: true } } },
          orderBy: { startsAt: 'asc' },
          take: 500,
        });
        return slots.map((s) => ({ ...slotView(s), booking: s.bookings[0] ?? null }));
      }

      const earliest = addTime(now, { hours: config.bookingMinLeadHours });
      const slots = await prisma.serviceSlot.findMany({
        where: { ...freeSlotWhere(now, config.bookingMinLeadHours), serviceId, startsAt: { gte: from > earliest ? from : earliest, lt: to } },
        orderBy: { startsAt: 'asc' },
        take: 500,
      });
      return slots.map(slotView);
    },
  };
}
