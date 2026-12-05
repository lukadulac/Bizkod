import 'dotenv/config';
import { z } from 'zod';
import { loadConfig } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import { createPrismaClient } from '../lib/prisma.js';
import { hashPassword } from '../modules/auth/password.js';
import { createStorage } from '../providers/storage.js';
import { seedDemoCatalog } from './seed-demo-catalog.js';
import { createDemoPhotos, type DemoPhotos } from './seed-demo-photos.js';
import { MONTHLY_PLAN } from './seed-data.js';
import { seedReferenceData } from './seed-reference.js';

// Idempotent seed:
// - always: Admin from env variables (ADR 0003) and reference data (countries, cities, categories, plan);
// - outside production: a demo Tourist and Guide with profiles, saved cards and one active Service,
//   plus a demo catalogue (seed-demo-catalog.ts): more Hosts and Tourists and fourteen more Services,
//   and stock photos for all of them (seed-demo-photos.ts, originals in backend/seed-images).
const SeedEnv = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  ADMIN_PASSWORD: z.string().min(8),
});

const config = loadConfig();
const env = SeedEnv.parse(process.env);
const prisma = createPrismaClient(config.databaseUrl);

/**
 * Creates a User or refreshes their password. Never changes the Role of an existing account
 * (prevents whoever first registered ADMIN_EMAIL from becoming admin) and revokes old sessions.
 */
async function upsertUser(user: {
  email: string;
  password: string;
  role: Role;
  firstName: string;
  lastName: string;
}): Promise<string> {
  const passwordHash = await hashPassword(user.password);
  const existing = await prisma.user.findUnique({ where: { email: user.email } });

  if (!existing) {
    const created = await prisma.user.create({
      data: { email: user.email, passwordHash, role: user.role, firstName: user.firstName, lastName: user.lastName },
    });
    console.info(`[seed] created ${user.role.padEnd(7)} ${user.email}`);
    return created.id;
  }
  if (existing.role !== user.role) {
    throw new Error(
      `[seed] ${user.email} already exists with role "${existing.role}", expected "${user.role}". Refusing to change it.`,
    );
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: existing.id }, data: { passwordHash } }),
    prisma.refreshToken.deleteMany({ where: { userId: existing.id } }),
  ]);
  console.info(`[seed] updated ${user.role.padEnd(7)} ${user.email}`);
  return existing.id;
}

/** Fixed ids, so re-running the seed updates the same demo rows instead of adding new ones. */
const DEMO_IDS = {
  touristCard: 'd0000000-0000-4000-8000-000000000001',
  guideCard: 'd0000000-0000-4000-8000-000000000002',
  service: 'd0000000-0000-4000-8000-000000000003',
  subscription: 'd0000000-0000-4000-8000-000000000004',
  subscriptionPayment: 'd0000000-0000-4000-8000-000000000005',
  slot: (index: number) => `d0000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`,
  pastSlot: (index: number) => `d0000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`,
  pendingBooking: 'd0000000-0000-4000-8000-000000000301',
  reviewedBooking: 'd0000000-0000-4000-8000-000000000302',
  toReviewBooking: 'd0000000-0000-4000-8000-000000000303',
  touristReview: 'd0000000-0000-4000-8000-000000000401',
  guideReview: 'd0000000-0000-4000-8000-000000000402',
};
const HOUR_MS = 60 * 60 * 1000;
const DEMO_SLOT_COUNT = 7;

/** Profiles, saved cards and one active Service with slots for the next 7 days. Not for production. */
async function seedDemoMarketplace(touristId: string, guideId: string, photos: DemoPhotos) {
  const spain = await prisma.country.findUniqueOrThrow({ where: { code: 'ES' } });
  const germany = await prisma.country.findUniqueOrThrow({ where: { code: 'DE' } });
  const barcelona = await prisma.city.findUniqueOrThrow({
    where: { countryId_slug: { countryId: spain.id, slug: 'barcelona' } },
  });
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: MONTHLY_PLAN.code } });
  const categories = await prisma.category.findMany({
    where: { slug: { in: ['food-drink', 'nightlife', 'solo-friendly'] } },
  });

  const touristProfile = { bio: 'Backpacking through Spain, love food markets.', homeCountryId: germany.id, languages: ['en', 'de'], phone: '+491701234567' };
  await prisma.profile.upsert({ where: { userId: touristId }, create: { userId: touristId, ...touristProfile }, update: touristProfile });

  const guideProfile = {
    bio: 'Born in Gràcia. I cook, I know every bar owner, and I like meeting people from everywhere.',
    homeCountryId: spain.id,
    languages: ['es', 'ca', 'en'],
    phone: '+34600111222',
    hasWhatsapp: true,
    hasViber: false,
    contactHours: '10-22 every day',
  };
  await prisma.profile.upsert({ where: { userId: guideId }, create: { userId: guideId, ...guideProfile }, update: guideProfile });
  await photos.avatar(touristId, 'ana');
  await photos.avatar(guideId, 'marko');

  // Demo provider tokens (ADR 0005). Card numbers are never stored.
  await prisma.paymentMethod.upsert({
    where: { id: DEMO_IDS.touristCard },
    create: {
      id: DEMO_IDS.touristCard,
      userId: touristId,
      providerPaymentMethodId: 'pm_demo_seed_tourist',
      brand: 'visa',
      last4: '4242',
      expMonth: 12,
      expYear: 2030,
      isDefault: true,
    },
    update: {},
  });
  await prisma.paymentMethod.upsert({
    where: { id: DEMO_IDS.guideCard },
    create: {
      id: DEMO_IDS.guideCard,
      userId: guideId,
      providerPaymentMethodId: 'pm_demo_seed_guide',
      brand: 'mastercard',
      last4: '4444',
      expMonth: 12,
      expYear: 2030,
      isDefault: true,
    },
    update: {},
  });

  const now = new Date();
  await prisma.service.upsert({
    where: { id: DEMO_IDS.service },
    create: {
      id: DEMO_IDS.service,
      guideId,
      cityId: barcelona.id,
      title: 'Tapas night with a local in Gràcia',
      description:
        'Three neighbourhood bars that tourists walk past, the dishes regulars order, and the stories behind them.',
      priceAmount: 3500,
      durationMinutes: 180,
      maxGuests: 4,
      meetingPoint: 'Plaça del Sol, by the fountain',
      latitude: 41.402365,
      longitude: 2.156861,
      status: 'active',
      publishedAt: now,
      categories: { create: categories.map((category) => ({ categoryId: category.id })) },
    },
    update: {},
  });
  await photos.servicePhotos(DEMO_IDS.service, guideId, ['tapas-gracia-1', 'tapas-gracia-2', 'tapas-gracia-3']);

  const periodEnd = new Date(now);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + plan.intervalMonths);
  await prisma.serviceSubscription.upsert({
    where: { id: DEMO_IDS.subscription },
    create: {
      id: DEMO_IDS.subscription,
      serviceId: DEMO_IDS.service,
      planId: plan.id,
      paymentMethodId: DEMO_IDS.guideCard,
      priceAmount: plan.priceAmount,
      currency: plan.currency,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      nextChargeAt: periodEnd,
      payments: {
        create: {
          id: DEMO_IDS.subscriptionPayment,
          payerId: guideId,
          purpose: 'subscription',
          paymentMethodId: DEMO_IDS.guideCard,
          amount: plan.priceAmount,
          currency: plan.currency,
          status: 'succeeded',
          providerPaymentId: 'pay_demo_seed_subscription',
          idempotencyKey: 'seed-subscription-first-period',
          periodStart: now,
          periodEnd,
          succeededAt: now,
        },
      },
    },
    update: {},
  });

  // One slot a day for the next 7 days, 17:00-20:00 UTC (18:00-21:00 in Barcelona in winter).
  // Updated from the last slot to the first, so moving the slots forward never makes two of them
  // overlap on the way (the database forbids overlapping slots of one Guide).
  for (let index = DEMO_SLOT_COUNT - 1; index >= 0; index--) {
    const startsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + index + 1, 17));
    const endsAt = new Date(startsAt.getTime() + 3 * 60 * 60 * 1000);
    await prisma.serviceSlot.upsert({
      where: { id: DEMO_IDS.slot(index) },
      create: { id: DEMO_IDS.slot(index), serviceId: DEMO_IDS.service, guideId, startsAt, endsAt },
      update: { startsAt, endsAt },
    });
  }

  console.info(`[seed] demo marketplace: 1 active service in Barcelona with ${DEMO_SLOT_COUNT} slots`);

  await seedDemoActivity(touristId, guideId, spain.id, now);
}

/**
 * Data for every screen (ticket 20): a city proposal waiting for the Admin, a request waiting for
 * the Guide, a completed booking with published reviews, and a completed booking still to review.
 * Created once; re-running the seed leaves them as the demo left them.
 */
async function seedDemoActivity(touristId: string, guideId: string, spainId: string, now: Date) {
  await prisma.city.upsert({
    where: { countryId_slug: { countryId: spainId, slug: 'sitges' } },
    create: { countryId: spainId, name: 'Sitges', slug: 'sitges', latitude: 41.2351, longitude: 1.8113, timezone: 'Europe/Madrid', status: 'pending', proposedById: guideId },
    update: {},
  });

  // Two past meetings, 3 and 2 days ago, 17:00-20:00 UTC. They never move, so they can't collide with the future slots.
  for (const [index, daysAgo] of [[0, 3], [1, 2]] as const) {
    const startsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo, 17));
    await prisma.serviceSlot.upsert({
      where: { id: DEMO_IDS.pastSlot(index) },
      create: { id: DEMO_IDS.pastSlot(index), serviceId: DEMO_IDS.service, guideId, startsAt, endsAt: new Date(startsAt.getTime() + 3 * HOUR_MS) },
      update: {},
    });
  }

  const service = await prisma.service.findUniqueOrThrow({ where: { id: DEMO_IDS.service } });
  const booking = (id: string, slotId: string, guests: number) => {
    const totalAmount = service.priceAmount; // one price per booking, any number of guests
    return {
      id,
      serviceId: service.id,
      slotId,
      touristId,
      guideId,
      paymentMethodId: DEMO_IDS.touristCard,
      guestsCount: guests,
      unitPriceAmount: service.priceAmount,
      totalAmount,
      commissionBps: config.commissionBps,
      platformFeeAmount: Math.floor((totalAmount * config.commissionBps) / 10_000 + 0.5),
      currency: service.currency,
      touristPhone: '+491701234567',
    };
  };

  // A request the Guide can accept or decline in the demo (the third future slot).
  const pendingSlot = await prisma.serviceSlot.findUniqueOrThrow({ where: { id: DEMO_IDS.slot(2) } });
  if (!(await prisma.booking.findUnique({ where: { id: DEMO_IDS.pendingBooking } }))) {
    const respondBy = new Date(Math.min(now.getTime() + config.bookingRespondHours * HOUR_MS, pendingSlot.startsAt.getTime()));
    await prisma.booking.create({ data: { ...booking(DEMO_IDS.pendingBooking, pendingSlot.id, 2), status: 'pending', respondBy } });
  }

  // Completed meetings, paid through the demo provider.
  for (const [id, slotId] of [[DEMO_IDS.reviewedBooking, DEMO_IDS.pastSlot(0)], [DEMO_IDS.toReviewBooking, DEMO_IDS.pastSlot(1)]] as const) {
    if (await prisma.booking.findUnique({ where: { id } })) continue;
    const slot = await prisma.serviceSlot.findUniqueOrThrow({ where: { id: slotId } });
    const reservedAt = new Date(slot.startsAt.getTime() - 48 * HOUR_MS);
    const data = booking(id, slotId, 1);
    await prisma.booking.create({
      data: {
        ...data,
        status: 'completed',
        respondBy: new Date(reservedAt.getTime() + config.bookingRespondHours * HOUR_MS),
        acceptedAt: reservedAt,
        paidAt: reservedAt,
        completedAt: slot.endsAt,
        createdAt: reservedAt,
        payments: {
          create: {
            payerId: touristId,
            purpose: 'booking',
            paymentMethodId: DEMO_IDS.touristCard,
            amount: data.totalAmount,
            currency: data.currency,
            status: 'succeeded',
            providerPaymentId: `pay_demo_seed_${id.slice(-3)}`,
            idempotencyKey: `seed-booking-${id}`,
            succeededAt: reservedAt,
          },
        },
      },
    });
  }

  // Both sides reviewed the first meeting: published, and counted in the ratings exactly once.
  if (!(await prisma.review.findUnique({ where: { id: DEMO_IDS.touristReview } }))) {
    const publishedAt = now;
    await prisma.$transaction([
      prisma.review.create({
        data: { id: DEMO_IDS.touristReview, bookingId: DEMO_IDS.reviewedBooking, serviceId: service.id, authorId: touristId, subjectId: guideId, direction: 'tourist_to_guide', rating: 5, comment: 'Marko knows everyone in Gràcia. Best patatas bravas of the trip.', publishedAt },
      }),
      prisma.review.create({
        data: { id: DEMO_IDS.guideReview, bookingId: DEMO_IDS.reviewedBooking, serviceId: service.id, authorId: guideId, subjectId: touristId, direction: 'guide_to_tourist', rating: 5, comment: 'On time, curious and kind. Welcome back any time.', publishedAt },
      }),
      prisma.profile.update({ where: { userId: guideId }, data: { ratingSum: { increment: 5 }, ratingCount: { increment: 1 } } }),
      prisma.profile.update({ where: { userId: touristId }, data: { ratingSum: { increment: 5 }, ratingCount: { increment: 1 } } }),
      prisma.service.update({ where: { id: service.id }, data: { ratingSum: { increment: 5 }, ratingCount: { increment: 1 } } }),
    ]);
  }
  console.info('[seed] demo activity: pending city Sitges, 1 pending request, 2 completed bookings (1 reviewed)');
}

async function main() {
  await upsertUser({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, role: 'admin', firstName: 'Admin', lastName: 'BizKod' });
  await seedReferenceData(prisma);

  if (config.nodeEnv !== 'production') {
    const password = 'Demo12345!';
    const touristId = await upsertUser({ email: 'turista@demo.local', password, role: 'tourist', firstName: 'Ana', lastName: 'Turistić' });
    const guideId = await upsertUser({ email: 'domacin@demo.local', password, role: 'guide', firstName: 'Marko', lastName: 'Domaćinović' });
    const photos = createDemoPhotos(prisma, createStorage(config));
    await seedDemoMarketplace(touristId, guideId, photos);
    await seedDemoCatalog(prisma, config, upsertUser, password, photos);
  }
}

main()
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
