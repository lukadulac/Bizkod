// Shared test factories (spec 0003, "Testing infrastructure"). They write rows directly through
// Prisma, not through the API, so each track can test its module before the other track's endpoints
// exist. Frozen after the foundation ticket: add track-specific helpers in your own test files.
import { randomUUID } from 'node:crypto';
import type {
  Booking,
  BookingStatus,
  City,
  Payment,
  PaymentMethod,
  Profile,
  Role,
  Service,
  ServiceSlot,
  ServiceStatus,
  ServiceSubscription,
  User,
} from '../src/generated/prisma/client.js';
import { addTime, FAKE_CLOCK_START } from '../src/lib/clock.js';
import { slugify } from '../src/lib/slug.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { signAccessToken } from '../src/modules/auth/tokens.js';
import { DemoPaymentProvider, TEST_CARDS } from '../src/providers/payment.js';
import { MONTHLY_PLAN } from '../src/scripts/seed-data.js';
import { baseConfig, prisma, seededCityId } from './helpers.js';

/** Password of every factory user. */
export const FACTORY_PASSWORD = 'factory-password-1';

let counter = 0;
const next = () => ++counter;
let passwordHash: Promise<string> | undefined;
const cardProvider = new DemoPaymentProvider(() => FAKE_CLOCK_START);

export interface FactoryUser {
  user: User;
  accessToken: string;
  /** Ready for `.set('Authorization', auth)`. */
  auth: string;
}

/** A user with a valid access token. Email is unique per call. */
export async function createUser(role: Role, overrides: Partial<Pick<User, 'email' | 'firstName' | 'lastName' | 'deactivatedAt'>> = {}): Promise<FactoryUser> {
  passwordHash ??= hashPassword(FACTORY_PASSWORD);
  const n = next();
  const user = await prisma.user.create({
    data: {
      email: overrides.email ?? `${role}-${n}-${randomUUID().slice(0, 8)}@example.com`,
      passwordHash: await passwordHash,
      role,
      firstName: overrides.firstName ?? `${role[0]!.toUpperCase()}${role.slice(1)}`,
      lastName: overrides.lastName ?? `Number${n}`,
      deactivatedAt: overrides.deactivatedAt ?? null,
    },
  });
  const accessToken = signAccessToken({ id: user.id, role: user.role }, baseConfig);
  return { user, accessToken, auth: `Bearer ${accessToken}` };
}

/** `contactComplete: true` sets a phone and WhatsApp, which publishing a Service requires. */
export async function createProfile(
  userId: string,
  { contactComplete = false, ...overrides }: { contactComplete?: boolean } & Partial<Omit<Profile, 'userId'>> = {},
): Promise<Profile> {
  return prisma.profile.create({
    data: {
      userId,
      bio: 'I like meeting people from everywhere.',
      languages: ['en', 'es'],
      ...(contactComplete && { phone: '+34600123456', hasWhatsapp: true, contactHours: '9-21 every day' }),
      ...overrides,
    },
  });
}

export type CardOutcome = keyof typeof TEST_CARDS;

/**
 * A saved card, tokenized by the demo provider so charges with it behave like the test card:
 * 'success' succeeds, 'insufficient_funds' and 'declined' fail. The first card of a user is the default.
 */
export async function createCard(
  userId: string,
  outcome: CardOutcome = 'success',
  { isDefault }: { isDefault?: boolean } = {},
): Promise<PaymentMethod> {
  const result = await cardProvider.createPaymentMethod({
    number: TEST_CARDS[outcome],
    expMonth: 12,
    expYear: FAKE_CLOCK_START.getUTCFullYear() + 5,
    cvc: '123',
  });
  if (!result.ok) throw new Error(`demo provider rejected test card: ${result.failureCode}`);
  const hasDefault = await prisma.paymentMethod.count({ where: { userId, isDefault: true, detachedAt: null } });
  return prisma.paymentMethod.create({
    data: {
      userId,
      provider: 'demo',
      providerPaymentMethodId: result.card.token,
      brand: result.card.brand,
      last4: result.card.last4,
      expMonth: result.card.expMonth,
      expYear: result.card.expYear,
      isDefault: isDefault ?? hasDefault === 0,
    },
  });
}

/** The user's default card, or a new 'success' card. */
async function defaultCard(userId: string): Promise<PaymentMethod> {
  const card = await prisma.paymentMethod.findFirst({ where: { userId, isDefault: true, detachedAt: null } });
  return card ?? createCard(userId, 'success');
}

export interface CreateServiceOptions extends Partial<Omit<Service, 'id' | 'guideId' | 'status'>> {
  status?: ServiceStatus;
  /** Defaults to seeded Barcelona. */
  cityId?: string;
  /** A live subscription with a paid first period. Only for 'active' and 'paused' Services. */
  withSubscription?: boolean;
  categorySlugs?: string[];
  /** Business "now" used for timestamps and the subscription period. Pass `clock.now()`. */
  now?: Date;
}

/** A Service in any status, with the timestamps its status needs. */
export async function createService(
  guideId: string,
  { status = 'draft', cityId, withSubscription = false, categorySlugs = ['food-drink'], now = FAKE_CLOCK_START, ...overrides }: CreateServiceOptions = {},
): Promise<{ service: Service; subscription: ServiceSubscription | null }> {
  if (withSubscription && status !== 'active' && status !== 'paused') {
    throw new Error(`withSubscription needs an active or paused Service, not "${status}"`);
  }
  const n = next();
  const publishedAt = status === 'draft' ? null : addTime(now, { days: -1 });
  const categories = await prisma.category.findMany({ where: { slug: { in: categorySlugs } } });
  const service = await prisma.service.create({
    data: {
      guideId,
      cityId: cityId ?? (await seededCityId('barcelona')),
      title: `Local experience ${n}`,
      description: 'An evening with a local: food, stories and the places tourists walk past.',
      priceAmount: 3500,
      durationMinutes: 180,
      maxGuests: 4,
      meetingPoint: 'Plaça del Sol, by the fountain',
      latitude: 41.402365,
      longitude: 2.156861,
      status,
      publishedAt,
      pausedAt: status === 'paused' ? now : null,
      archivedAt: status === 'archived' ? now : null,
      categories: { create: categories.map((c) => ({ categoryId: c.id })) },
      ...overrides,
    },
  });
  if (!withSubscription) return { service, subscription: null };

  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: MONTHLY_PLAN.code } });
  const card = await defaultCard(guideId);
  const periodStart = publishedAt!;
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + plan.intervalMonths);
  const paused = status === 'paused';
  const subscription = await prisma.serviceSubscription.create({
    data: {
      serviceId: service.id,
      planId: plan.id,
      paymentMethodId: card.id,
      status: 'active',
      priceAmount: plan.priceAmount,
      currency: plan.currency,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: paused,
      nextChargeAt: paused ? null : periodEnd,
      payments: {
        create: {
          payerId: guideId,
          purpose: 'subscription',
          paymentMethodId: card.id,
          amount: plan.priceAmount,
          currency: plan.currency,
          status: 'succeeded',
          provider: 'demo',
          providerPaymentId: `pay_demo_${randomUUID().replaceAll('-', '')}`,
          idempotencyKey: `factory:subscription:${randomUUID()}`,
          periodStart,
          periodEnd,
          succeededAt: periodStart,
        },
      },
    },
  });
  return { service, subscription };
}

/**
 * A slot of the Service. Without `startsAt`, each call gets its own time (3 days after `now`,
 * then 6 hours apart), so slots of one Guide never overlap. `endsAt` defaults to start + duration.
 */
export async function createSlot(
  serviceId: string,
  { startsAt, endsAt, now = FAKE_CLOCK_START }: { startsAt?: Date; endsAt?: Date; now?: Date } = {},
): Promise<ServiceSlot> {
  const service = await prisma.service.findUniqueOrThrow({ where: { id: serviceId } });
  const start = startsAt ?? addTime(now, { days: 3, hours: next() * 6 });
  return prisma.serviceSlot.create({
    data: {
      serviceId,
      guideId: service.guideId,
      startsAt: start,
      endsAt: endsAt ?? addTime(start, { minutes: service.durationMinutes }),
    },
  });
}

export interface CreateBookingOptions {
  slotId: string;
  touristId: string;
  status?: BookingStatus;
  guestsCount?: number;
  /** Defaults to the tourist's default card (a 'success' card is created if they have none). */
  paymentMethodId?: string;
  touristPhone?: string;
  /** Business "now": the reservation time. Pass `clock.now()`. */
  now?: Date;
}

/**
 * A Booking in any status, with the price copied from the Service and the timestamps the CHECK
 * constraints require. Paid, completed and no-show bookings get a succeeded payment; payment_failed
 * gets a failed one. Choose slot times that make sense for the status (e.g. a past slot for completed).
 */
export async function createBooking({
  slotId,
  touristId,
  status = 'pending',
  guestsCount = 1,
  paymentMethodId,
  touristPhone = '+491701234567',
  now = FAKE_CLOCK_START,
}: CreateBookingOptions): Promise<{ booking: Booking; payment: Payment | null }> {
  const slot = await prisma.serviceSlot.findUniqueOrThrow({ where: { id: slotId }, include: { service: true } });
  const cardId = paymentMethodId ?? (await defaultCard(touristId)).id;
  const totalAmount = slot.service.priceAmount; // one price per booking, any number of guests
  const commissionBps = baseConfig.commissionBps;
  const earliest = (a: Date, b: Date) => (a < b ? a : b);

  const accepted = ['payment_failed', 'paid', 'completed', 'no_show'].includes(status);
  const paid = ['paid', 'completed', 'no_show'].includes(status);
  const booking = await prisma.booking.create({
    data: {
      serviceId: slot.serviceId,
      slotId,
      touristId,
      guideId: slot.guideId,
      paymentMethodId: cardId,
      status,
      guestsCount,
      unitPriceAmount: slot.service.priceAmount,
      totalAmount,
      commissionBps,
      platformFeeAmount: Math.round((totalAmount * commissionBps) / 10_000),
      currency: slot.service.currency,
      touristPhone,
      respondBy: earliest(addTime(now, { hours: baseConfig.bookingRespondHours }), slot.startsAt),
      payBy: status === 'payment_failed' ? earliest(addTime(now, { hours: baseConfig.bookingPayRetryHours }), slot.startsAt) : null,
      acceptedAt: accepted ? now : null,
      paidAt: paid ? now : null,
      declinedAt: status === 'declined' ? now : null,
      expiredAt: status === 'expired' ? now : null,
      canceledAt: status === 'canceled' ? now : null,
      canceledBy: status === 'canceled' ? 'tourist' : null,
      completedAt: status === 'completed' || status === 'no_show' ? slot.endsAt : null,
      noShowAt: status === 'no_show' ? slot.endsAt : null,
    },
  });

  if (!accepted) return { booking, payment: null };
  const payment = await prisma.payment.create({
    data: {
      payerId: touristId,
      purpose: 'booking',
      bookingId: booking.id,
      paymentMethodId: cardId,
      amount: totalAmount,
      currency: booking.currency,
      status: paid ? 'succeeded' : 'failed',
      provider: 'demo',
      providerPaymentId: `pay_demo_${randomUUID().replaceAll('-', '')}`,
      idempotencyKey: `factory:booking:${booking.id}:attempt:1`,
      failureCode: paid ? null : 'insufficient_funds',
      failureMessage: paid ? null : 'Your card has insufficient funds.',
      succeededAt: paid ? now : null,
      failedAt: paid ? null : now,
    },
  });
  return { booking, payment };
}

/** A city proposed by a Guide, waiting for Admin approval. Spain by default. */
export async function createPendingCity(
  guideId: string,
  overrides: Partial<Pick<City, 'name' | 'latitude' | 'longitude' | 'timezone' | 'countryId'>> = {},
): Promise<City> {
  const name = overrides.name ?? `Testville ${next()}`;
  const countryId = overrides.countryId ?? (await prisma.country.findUniqueOrThrow({ where: { code: 'ES' } })).id;
  return prisma.city.create({
    data: {
      countryId,
      name,
      slug: slugify(name),
      latitude: overrides.latitude ?? 40.0,
      longitude: overrides.longitude ?? -3.0,
      timezone: overrides.timezone ?? 'Europe/Madrid',
      status: 'pending',
      proposedById: guideId,
    },
  });
}
