import 'dotenv/config';
import { z } from 'zod';
import { loadConfig } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import { createPrismaClient } from '../lib/prisma.js';
import { slugify } from '../lib/slug.js';
import { hashPassword } from '../modules/auth/password.js';
import { CATEGORIES, CITIES, COUNTRY_CODES, COUNTRY_DEFAULT_TIMEZONES, MONTHLY_PLAN } from './seed-data.js';

// Idempotent seed:
// - always: Admin from env variables (ADR 0003) and reference data (countries, cities, categories, plan);
// - outside production: a demo Tourist and Guide with profiles, saved cards and one active Service.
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

/** Countries, launch cities, categories and the subscription plan. Safe to run in production. */
async function seedReferenceData() {
  const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
  for (const code of COUNTRY_CODES) {
    const name = regionNames.of(code) ?? code;
    const defaultTimezone = COUNTRY_DEFAULT_TIMEZONES[code] ?? null;
    await prisma.country.upsert({
      where: { code },
      create: { code, name, defaultTimezone },
      update: { name, defaultTimezone },
    });
  }

  for (const city of CITIES) {
    const country = await prisma.country.findUniqueOrThrow({ where: { code: city.country } });
    const slug = slugify(city.name);
    const data = {
      name: city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone,
      status: 'approved' as const,
    };
    await prisma.city.upsert({
      where: { countryId_slug: { countryId: country.id, slug } },
      create: { countryId: country.id, slug, ...data },
      update: data,
    });
  }

  for (const [index, category] of CATEGORIES.entries()) {
    const data = { name: category.name, kind: category.kind, icon: category.icon, sortOrder: index };
    await prisma.category.upsert({ where: { slug: category.slug }, create: { slug: category.slug, ...data }, update: data });
  }

  const { code, ...plan } = MONTHLY_PLAN;
  await prisma.subscriptionPlan.upsert({ where: { code }, create: { code, ...plan }, update: plan });

  console.info(
    `[seed] reference data: ${COUNTRY_CODES.length} countries, ${CITIES.length} cities, ${CATEGORIES.length} categories, plan "${code}"`,
  );
}

/** Fixed ids, so re-running the seed updates the same demo rows instead of adding new ones. */
const DEMO_IDS = {
  touristCard: 'd0000000-0000-4000-8000-000000000001',
  guideCard: 'd0000000-0000-4000-8000-000000000002',
  service: 'd0000000-0000-4000-8000-000000000003',
  subscription: 'd0000000-0000-4000-8000-000000000004',
  subscriptionPayment: 'd0000000-0000-4000-8000-000000000005',
  slot: (index: number) => `d0000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`,
};
const DEMO_SLOT_COUNT = 7;

/** Profiles, saved cards and one active Service with slots for the next 7 days. Not for production. */
async function seedDemoMarketplace(touristId: string, guideId: string) {
  const spain = await prisma.country.findUniqueOrThrow({ where: { code: 'ES' } });
  const germany = await prisma.country.findUniqueOrThrow({ where: { code: 'DE' } });
  const barcelona = await prisma.city.findUniqueOrThrow({
    where: { countryId_slug: { countryId: spain.id, slug: 'barcelona' } },
  });
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: MONTHLY_PLAN.code } });
  const categories = await prisma.category.findMany({
    where: { slug: { in: ['food-drink', 'nightlife', 'solo-friendly'] } },
  });

  const touristProfile = { bio: 'Backpacking through Spain, love food markets.', homeCountryId: germany.id, languages: ['en', 'de'] };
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
}

async function main() {
  await upsertUser({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, role: 'admin', firstName: 'Admin', lastName: 'BizKod' });
  await seedReferenceData();

  if (config.nodeEnv !== 'production') {
    const touristId = await upsertUser({ email: 'turista@demo.local', password: 'Demo12345!', role: 'tourist', firstName: 'Ana', lastName: 'Turistić' });
    const guideId = await upsertUser({ email: 'domacin@demo.local', password: 'Demo12345!', role: 'guide', firstName: 'Marko', lastName: 'Domaćinović' });
    await seedDemoMarketplace(touristId, guideId);
  }
}

main()
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
