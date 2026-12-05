import type { Router } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createAppContext } from '../src/app-context.js';
import { loadConfig, type Config } from '../src/config/env.js';
import { createBackgroundTasks } from '../src/lib/background.js';
import { FakeClock } from '../src/lib/clock.js';
import { createPrismaClient } from '../src/lib/prisma.js';
import { InMemoryMailer, type Mailer } from '../src/mail/mailer.js';
import { DemoPaymentProvider, type PaymentProvider } from '../src/providers/payment.js';
import { InMemoryStorage, type StorageProvider } from '../src/providers/storage.js';
import { assertTestDatabase } from './test-db-guard.js';

export const baseConfig = loadConfig();
assertTestDatabase(baseConfig.databaseUrl);

export const prisma = createPrismaClient(baseConfig.databaseUrl);

interface TestAppOptions {
  config?: Partial<Config>;
  mailer?: Mailer;
  extraRoutes?: Router;
  clock?: FakeClock;
  paymentProvider?: PaymentProvider;
  storage?: StorageProvider;
}

/**
 * An app wired with test doubles: FakeClock (move time with `clock.advance`), the demo payment
 * provider (test cards decide the outcome) and in-memory storage. Override any of them.
 */
export function buildTestApp({
  config: overrides = {},
  mailer: customMailer,
  extraRoutes,
  clock = new FakeClock(),
  paymentProvider,
  storage = new InMemoryStorage(),
}: TestAppOptions = {}) {
  const config = { ...baseConfig, ...overrides };
  const mailer = new InMemoryMailer();
  const ctx = createAppContext({
    config,
    prisma,
    mailer: customMailer ?? mailer,
    background: createBackgroundTasks(),
    clock,
    paymentProvider: paymentProvider ?? new DemoPaymentProvider(() => clock.now()),
    storage,
  });
  const app = createApp(ctx, { extraRoutes });
  return {
    app,
    ctx,
    mailer,
    background: ctx.background,
    config,
    clock,
    paymentProvider: ctx.paymentProvider,
    storage,
    api: () => request(app),
  };
}

/** Every table with user-generated data except `users` and `cities`, which need special handling. */
const USER_DATA_TABLES = [
  'reports',
  'review_photos',
  'reviews',
  'payment_events',
  'refunds',
  'payments',
  'bookings',
  'service_subscriptions',
  'payment_methods',
  'favorites',
  'service_slots',
  'service_photos',
  'service_categories',
  'services',
  'profiles',
  'files',
  'refresh_tokens',
  'password_reset_tokens',
];

/**
 * Clears all user data and keeps reference data (countries, the seeded approved cities with their
 * ids, categories, the monthly plan). `TRUNCATE users CASCADE` is not used because it would also
 * wipe `cities`, which reference the users who proposed or reviewed them.
 */
export async function resetDb() {
  assertTestDatabase(baseConfig.databaseUrl);
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`TRUNCATE TABLE ${USER_DATA_TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY`),
    // Cities proposed in tests; merged duplicates first (they point at their target city).
    prisma.$executeRawUnsafe('DELETE FROM "cities" WHERE "merged_into_id" IS NOT NULL'),
    prisma.$executeRawUnsafe('DELETE FROM "cities" WHERE "proposed_by_id" IS NOT NULL'),
    // Seeded cities back to their seeded state, in case a test changed them.
    prisma.city.updateMany({
      data: { status: 'approved', reviewedById: null, reviewedAt: null },
    }),
    prisma.$executeRawUnsafe('DELETE FROM "users"'),
  ]);
}

/** Id of a seeded approved city, e.g. `await seededCityId('malaga')`. Seeded city ids survive resetDb. */
export async function seededCityId(slug = 'barcelona'): Promise<string> {
  const city = await prisma.city.findFirst({ where: { slug, proposedById: null } });
  if (!city) throw new Error(`"${slug}" is not a seeded city`);
  return city.id;
}

export const validTourist = {
  email: 'ana@example.com',
  password: 'sigurna-lozinka-1',
  firstName: 'Ana',
  lastName: 'Anić',
  role: 'tourist',
  phone: '+381601234567',
} as const;

export const validGuide = {
  email: 'marko@example.com',
  password: 'sigurna-lozinka-2',
  firstName: 'Marko',
  lastName: 'Marković',
  role: 'guide',
} as const;
