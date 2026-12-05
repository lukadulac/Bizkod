import type { Config } from '../../config/env.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { addTime } from '../../lib/clock.js';
import { imageView } from '../files/files.service.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';

export const BOOKING_INCLUDE = {
  slot: true,
  service: {
    include: {
      city: true,
      photos: { include: { file: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
    },
  },
  guide: { include: USER_BLOCK_INCLUDE },
  tourist: { include: { profile: { include: { avatar: true, homeCountry: true } } } },
  paymentMethod: true,
  payments: { orderBy: { createdAt: 'desc' } },
  reviews: { include: { photos: { include: { file: true }, orderBy: { sortOrder: 'asc' } } } },
} satisfies Prisma.BookingInclude;

export type BookingRow = Prisma.BookingGetPayload<{ include: typeof BOOKING_INCLUDE }>;
export type BookingRole = 'tourist' | 'guide' | 'admin';

/** Contacts are shown while paid, and after completion until the review window closes (spec 0002). */
export function contactRevealed(b: Pick<BookingRow, 'status' | 'slot'>, now: Date, config: Pick<Config, 'reviewWindowDays'>): boolean {
  if (b.status === 'paid') return true;
  return b.status === 'completed' && now < addTime(b.slot.endsAt, { days: config.reviewWindowDays });
}

/** The latest successful (or refunded) payment of a booking, if any. */
export function successfulPayment(b: Pick<BookingRow, 'payments'>) {
  return b.payments.find((p) => p.status === 'succeeded' || p.status === 'refunded' || p.status === 'partially_refunded') ?? null;
}

export interface BookingViewExtras {
  /** Published guide_to_tourist reviews about the Tourist (Guide's view of a request). */
  touristReviews?: unknown[];
  /** Lists leave the contact out: only GET /bookings/:id returns it (spec 0002, "Contact reveal"). */
  list?: boolean;
}

/** A Booking as one of its participants (or an Admin) sees it. */
export function bookingView(b: BookingRow, role: BookingRole, now: Date, config: Config, extras: BookingViewExtras = {}) {
  const payment = b.payments[0];
  const tp = b.tourist.profile;
  return {
    id: b.id,
    status: b.status,
    myRole: role,
    guestsCount: b.guestsCount,
    unitPriceAmount: b.unitPriceAmount,
    totalAmount: b.totalAmount,
    currency: b.currency,
    ...(role !== 'tourist' && {
      commissionBps: b.commissionBps,
      platformFeeAmount: b.platformFeeAmount,
      guideAmount: b.totalAmount - b.platformFeeAmount,
    }),
    respondBy: b.respondBy,
    payBy: b.payBy,
    freeCancellationUntil: addTime(b.slot.startsAt, { hours: -config.freeCancellationHours }),
    acceptedAt: b.acceptedAt,
    paidAt: b.paidAt,
    declinedAt: b.declinedAt,
    expiredAt: b.expiredAt,
    canceledAt: b.canceledAt,
    canceledBy: b.canceledBy,
    cancelReason: b.cancelReason,
    completedAt: b.completedAt,
    noShowAt: b.noShowAt,
    createdAt: b.createdAt,
    slot: { id: b.slot.id, startsAt: b.slot.startsAt, endsAt: b.slot.endsAt },
    service: {
      id: b.service.id,
      title: b.service.title,
      status: b.service.status,
      durationMinutes: b.service.durationMinutes,
      meetingPoint: b.service.meetingPoint,
      latitude: b.service.latitude,
      longitude: b.service.longitude,
      coverPhoto: imageView(b.service.photos[0]?.file),
      city: { id: b.service.city.id, name: b.service.city.name, timezone: b.service.city.timezone },
    },
    guide: userBlock(b.guide),
    tourist: {
      ...userBlock(b.tourist),
      homeCountry: tp?.homeCountry ? { code: tp.homeCountry.code, name: tp.homeCountry.name } : null,
      ...(extras.touristReviews && { reviews: extras.touristReviews }),
    },
    ...(role === 'tourist' && {
      paymentMethod: { id: b.paymentMethod.id, brand: b.paymentMethod.brand, last4: b.paymentMethod.last4 },
    }),
    lastPayment: payment ? { status: payment.status, failureCode: payment.failureCode, createdAt: payment.createdAt } : null,
    ...(role !== 'admin' && { review: reviewSection(b, role, now, config) }),
    ...(!extras.list && { contact: role !== 'admin' && contactRevealed(b, now, config) ? contactFor(b, role) : null }),
  };
}

/** Each side sees the other's contact; the Guide's comes from their profile, the Tourist's from the booking. */
function contactFor(b: BookingRow, role: 'tourist' | 'guide') {
  if (role === 'guide') return { phone: b.touristPhone };
  const p = b.guide.profile;
  return { phone: p?.phone ?? null, hasWhatsapp: p?.hasWhatsapp ?? false, hasViber: p?.hasViber ?? false, contactHours: p?.contactHours ?? null };
}

/** What the booking page shows about reviews: whether the caller can still write one, and theirs. */
function reviewSection(b: BookingRow, role: 'tourist' | 'guide', now: Date, config: Pick<Config, 'reviewWindowDays'>) {
  const myDirection = role === 'tourist' ? 'tourist_to_guide' : 'guide_to_tourist';
  const mine = b.reviews.find((r) => r.direction === myDirection);
  const theirs = b.reviews.find((r) => r.direction !== myDirection);
  const deadline = addTime(b.slot.endsAt, { days: config.reviewWindowDays });
  return {
    canReview: b.status === 'completed' && !mine && now < deadline,
    deadline,
    mine: mine ? { id: mine.id, rating: mine.rating, comment: mine.comment, publishedAt: mine.publishedAt } : null,
    // The other side's review only once published (blind until then).
    theirs: theirs?.publishedAt ? { id: theirs.id, rating: theirs.rating, comment: theirs.comment, publishedAt: theirs.publishedAt } : null,
    theirsWritten: Boolean(theirs),
  };
}
