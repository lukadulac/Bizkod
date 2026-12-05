import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingStatus, ServiceStatus } from '../src/generated/prisma/enums.js';
import { loadConfig } from '../src/config/env.js';
import { startJobTimer } from '../src/jobs/runner.js';
import { FakeClock, FAKE_CLOCK_START } from '../src/lib/clock.js';
import { violatedConstraint } from '../src/lib/db-errors.js';
import { DemoPaymentProvider, TEST_CARDS } from '../src/providers/payment.js';
import { InMemoryStorage, LocalDiskStorage, type StorageProvider } from '../src/providers/storage.js';
import { CATEGORIES, CITIES, COUNTRY_CODES } from '../src/scripts/seed-data.js';
import {
  createBooking,
  createCard,
  createPendingCity,
  createProfile,
  createService,
  createSlot,
  createUser,
} from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('POST /api/admin/jobs/run', () => {
  it('requires a token', async () => {
    const { api } = buildTestApp();
    const res = await api().post('/api/admin/jobs/run');
    expect(res.status).toBe(401);
  });

  it.each(['tourist', 'guide'] as const)('refuses a %s with 403', async (role) => {
    const { api } = buildTestApp();
    const { auth } = await createUser(role);
    const res = await api().post('/api/admin/jobs/run').set('Authorization', auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('runs the five jobs in order for an admin and returns a count per job', async () => {
    const { api } = buildTestApp();
    const { auth } = await createUser('admin');
    const res = await api().post('/api/admin/jobs/run').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.jobs)).toEqual([
      'expireBookings',
      'completeBookings',
      'renewSubscriptions',
      'publishDueReviews',
      'cleanupPendingFiles',
    ]);
    expect(Object.values(res.body.jobs)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('job timer', () => {
  it('is off when JOBS_INTERVAL_SECONDS is 0', async () => {
    const { ctx } = buildTestApp({ config: { jobsIntervalSeconds: 0 } });
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    const timer = startJobTimer(ctx);
    expect(setIntervalSpy).not.toHaveBeenCalled();
    await timer.stop();
    setIntervalSpy.mockRestore();
  });
});

describe('module wiring', () => {
  it('answers unknown marketplace paths with the standard 404', async () => {
    const { api } = buildTestApp();
    const res = await api().get('/api/services/does-not-exist-yet');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('keeps the auth routes working', async () => {
    const { api } = buildTestApp();
    const { auth, user } = await createUser('tourist');
    const res = await api().get('/api/auth/me').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });
});

describe('resetDb', () => {
  it('clears user data but keeps reference data and seeded city ids', async () => {
    const barcelonaBefore = await seededCityId('barcelona');
    const { user: guide } = await createUser('guide');
    await createPendingCity(guide.id);
    await createService(guide.id, { status: 'active', withSubscription: true });

    await resetDb();

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.service.count()).toBe(0);
    expect(await prisma.country.count()).toBe(COUNTRY_CODES.length);
    expect(await prisma.category.count()).toBe(CATEGORIES.length);
    expect(await prisma.subscriptionPlan.count({ where: { code: 'monthly' } })).toBe(1);
    expect(await prisma.city.count()).toBe(CITIES.length);
    expect(await prisma.city.count({ where: { status: 'approved' } })).toBe(CITIES.length);
    expect(await seededCityId('barcelona')).toBe(barcelonaBefore);
  });
});

describe('factories', () => {
  it('createUser returns a token the API accepts, for every role', async () => {
    const { api } = buildTestApp();
    for (const role of ['tourist', 'guide', 'admin'] as const) {
      const { auth } = await createUser(role);
      const res = await api().get('/api/auth/me').set('Authorization', auth);
      expect(res.body.user.role).toBe(role);
    }
  });

  it('createProfile can make the contact complete', async () => {
    const { user } = await createUser('guide');
    const profile = await createProfile(user.id, { contactComplete: true });
    expect(profile.phone).toMatch(/^\+/);
    expect(profile.hasWhatsapp).toBe(true);
  });

  it('createCard makes the first card the default and encodes the outcome in the token', async () => {
    const { user } = await createUser('tourist');
    const ok = await createCard(user.id, 'success');
    const poor = await createCard(user.id, 'insufficient_funds');
    const declined = await createCard(user.id, 'declined');
    expect(ok.isDefault).toBe(true);
    expect(poor.isDefault).toBe(false);
    expect(poor.last4).toBe('9995');

    const provider = new DemoPaymentProvider(() => FAKE_CLOCK_START);
    const charge = (token: string) =>
      provider.charge({ token, amount: 100, currency: 'EUR', idempotencyKey: token });
    expect((await charge(ok.providerPaymentMethodId)).ok).toBe(true);
    expect(await charge(poor.providerPaymentMethodId)).toMatchObject({ ok: false, failureCode: 'insufficient_funds' });
    expect(await charge(declined.providerPaymentMethodId)).toMatchObject({ ok: false, failureCode: 'card_declined' });
  });

  it.each<ServiceStatus>(['draft', 'active', 'paused', 'archived'])('createService makes a valid %s Service', async (status) => {
    const { user } = await createUser('guide');
    const { service, subscription } = await createService(user.id, { status });
    expect(service.status).toBe(status);
    expect(subscription).toBeNull();
    expect(await prisma.serviceCategory.count({ where: { serviceId: service.id } })).toBe(1);
  });

  it.each<ServiceStatus>(['active', 'paused'])('createService can add a live subscription to a %s Service', async (status) => {
    const { user } = await createUser('guide');
    const { subscription } = await createService(user.id, { status, withSubscription: true });
    expect(subscription?.status).toBe('active');
    expect(subscription?.cancelAtPeriodEnd).toBe(status === 'paused');
    const payments = await prisma.payment.findMany({ where: { subscriptionId: subscription!.id } });
    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('succeeded');
  });

  it('createService refuses a subscription on a draft', async () => {
    const { user } = await createUser('guide');
    await expect(createService(user.id, { status: 'draft', withSubscription: true })).rejects.toThrow();
  });

  it('createSlot gives each slot of a guide its own time', async () => {
    const { user } = await createUser('guide');
    const { service: first } = await createService(user.id, { status: 'active' });
    const { service: second } = await createService(user.id, { status: 'active' });
    const slots = [await createSlot(first.id), await createSlot(first.id), await createSlot(second.id)];
    expect(new Set(slots.map((s) => s.startsAt.getTime())).size).toBe(3);
  });

  it.each<BookingStatus>(['pending', 'payment_failed', 'paid', 'declined', 'expired', 'canceled', 'completed', 'no_show'])(
    'createBooking makes a valid %s Booking',
    async (status) => {
      const { user: guide } = await createUser('guide');
      const { user: tourist } = await createUser('tourist');
      const { service } = await createService(guide.id, { status: 'active', withSubscription: true });
      const slot = await createSlot(service.id);

      const { booking, payment } = await createBooking({ slotId: slot.id, touristId: tourist.id, status, guestsCount: 2 });

      expect(booking.status).toBe(status);
      expect(booking.totalAmount).toBe(service.priceAmount * 2);
      expect(booking.platformFeeAmount).toBe(Math.round(booking.totalAmount / 10));
      const expectedPayment = { paid: 'succeeded', completed: 'succeeded', no_show: 'succeeded', payment_failed: 'failed' }[
        status as string
      ];
      expect(payment?.status).toBe(expectedPayment);
    },
  );

  it('createPendingCity proposes a city that waits for approval', async () => {
    const { user } = await createUser('guide');
    const city = await createPendingCity(user.id, { name: 'San Sebastián' });
    expect(city.status).toBe('pending');
    expect(city.slug).toBe('san-sebastian');
    expect(city.proposedById).toBe(user.id);
  });
});

describe('database constraint errors', () => {
  it('violatedConstraint names the exclusion and partial unique constraints', async () => {
    const { user: guide } = await createUser('guide');
    const { user: tourist } = await createUser('tourist');
    const { service } = await createService(guide.id, { status: 'active' });
    const slot = await createSlot(service.id);

    const overlap = await createSlot(service.id, { startsAt: slot.startsAt }).catch((e: unknown) => e);
    expect(violatedConstraint(overlap)).toBe('service_slots_no_overlap');

    await createBooking({ slotId: slot.id, touristId: tourist.id });
    const taken = await createBooking({ slotId: slot.id, touristId: tourist.id }).catch((e: unknown) => e);
    expect(violatedConstraint(taken)).toBe('bookings_one_live_per_slot');

    expect(violatedConstraint(new Error('plain'))).toBeUndefined();
  });
});

describe('FakeClock', () => {
  it('stands still until set or advanced', () => {
    const clock = new FakeClock();
    expect(clock.now()).toEqual(FAKE_CLOCK_START);
    clock.advance({ days: 1, hours: 2, minutes: 3 });
    expect(clock.now().getTime() - FAKE_CLOCK_START.getTime()).toBe(((24 + 2) * 60 + 3) * 60_000);
    clock.set(new Date('2031-01-01T00:00:00Z'));
    expect(clock.now().toISOString()).toBe('2031-01-01T00:00:00.000Z');
  });

  it('is the clock the app context uses', () => {
    const clock = new FakeClock();
    const { ctx } = buildTestApp({ clock });
    clock.advance({ hours: 5 });
    expect(ctx.clock.now()).toEqual(clock.now());
  });
});

describe('DemoPaymentProvider', () => {
  const provider = () => new DemoPaymentProvider(() => FAKE_CLOCK_START);
  const card = (number: string) => ({ number, expMonth: 12, expYear: 2035, cvc: '123' });

  async function tokenFor(number: string) {
    const result = await provider().createPaymentMethod(card(number));
    if (!result.ok) throw new Error(result.failureCode);
    return result.card;
  }

  it('tokenizes a card and keeps only display data', async () => {
    const tokenized = await tokenFor('4242 4242 4242 4242');
    expect(tokenized).toMatchObject({ brand: 'visa', last4: '4242', expMonth: 12, expYear: 2035 });
    expect(tokenized.token).toMatch(/^pm_demo_success_/);
    expect(JSON.stringify(tokenized)).not.toContain(TEST_CARDS.success);
  });

  it('decides the charge by the test card', async () => {
    const p = provider();
    const charge = async (number: string) =>
      p.charge({ token: (await tokenFor(number)).token, amount: 3500, currency: 'EUR', idempotencyKey: number });
    expect(await charge(TEST_CARDS.success)).toMatchObject({ ok: true });
    expect(await charge(TEST_CARDS.insufficient_funds)).toMatchObject({ ok: false, failureCode: 'insufficient_funds' });
    expect(await charge(TEST_CARDS.declined)).toMatchObject({ ok: false, failureCode: 'card_declined' });
  });

  it('returns the first result for a repeated idempotency key', async () => {
    const p = provider();
    const { token } = await tokenFor(TEST_CARDS.success);
    const first = await p.charge({ token, amount: 3500, currency: 'EUR', idempotencyKey: 'booking:1:attempt:1' });
    const again = await p.charge({ token, amount: 3500, currency: 'EUR', idempotencyKey: 'booking:1:attempt:1' });
    const other = await p.charge({ token, amount: 3500, currency: 'EUR', idempotencyKey: 'booking:1:attempt:2' });
    expect(again).toEqual(first);
    expect(other.providerPaymentId).not.toBe(first.providerPaymentId);
  });

  it('emits an event per charge and refunds demo payments', async () => {
    const p = provider();
    const { token } = await tokenFor(TEST_CARDS.success);
    const charge = await p.charge({ token, amount: 3500, currency: 'EUR', idempotencyKey: 'k1' });
    expect(charge.events[0]?.type).toBe('charge.succeeded');
    const refund = await p.refund({ providerPaymentId: charge.providerPaymentId, amount: 3500, idempotencyKey: 'r1' });
    expect(refund).toMatchObject({ ok: true });
    expect(refund.events[0]?.type).toBe('refund.succeeded');
  });

  it('rejects invalid numbers, expired cards and bad CVCs', async () => {
    const p = provider();
    expect(await p.createPaymentMethod(card('4242424242424241'))).toMatchObject({ ok: false, failureCode: 'invalid_number' });
    expect(await p.createPaymentMethod({ ...card(TEST_CARDS.success), expYear: 2029 })).toMatchObject({
      ok: false,
      failureCode: 'invalid_expiry',
    });
    expect(await p.createPaymentMethod({ ...card(TEST_CARDS.success), cvc: '12' })).toMatchObject({
      ok: false,
      failureCode: 'invalid_cvc',
    });
  });

  it('never logs card numbers', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const p = provider();
    const { token } = await tokenFor(TEST_CARDS.insufficient_funds);
    await p.charge({ token, amount: 100, currency: 'EUR', idempotencyKey: 'log-check' });
    await p.createPaymentMethod(card('4000000000009996'));
    const logged = spies.flatMap((s) => s.mock.calls).flat().map(String).join(' ');
    expect(logged).not.toContain(TEST_CARDS.insufficient_funds);
    spies.forEach((s) => s.mockRestore());
  });
});

describe('StorageProvider', () => {
  async function exercise(storage: StorageProvider) {
    const key = 'service_photo/2030/03/0b6f0c6e-8a7d-4a0e-9c1e-2b1f1f1f1f1f.webp';
    await storage.put(key, Buffer.from('image bytes'), 'image/webp');
    const stored = await storage.getStream(key);
    expect(stored?.contentType).toBe('image/webp');
    expect(await text(stored!.stream)).toBe('image bytes');
    expect(storage.publicUrl(key)).toBe(`/api/files/content/${key}`);
    await storage.delete(key);
    expect(await storage.getStream(key)).toBeNull();
    await storage.delete(key); // deleting a missing key is fine
    await expect(storage.put('../outside.webp', Buffer.from('x'), 'image/webp')).rejects.toThrow('Invalid storage key');
  }

  it('InMemoryStorage stores, serves and deletes', async () => {
    await exercise(new InMemoryStorage());
  });

  it('LocalDiskStorage stores, serves and deletes inside its folder', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'bizkod-storage-'));
    try {
      await exercise(new LocalDiskStorage(dir));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('config', () => {
  const env = { DATABASE_URL: 'postgresql://x@localhost/x_test', JWT_ACCESS_SECRET: 'x'.repeat(32) };

  it('has the spec 0002 defaults', () => {
    const config = loadConfig(env);
    expect(config).toMatchObject({
      commissionBps: 1000,
      bookingRespondHours: 24,
      bookingPayRetryHours: 12,
      bookingMinLeadHours: 2,
      freeCancellationHours: 48,
      subscriptionGraceDays: 3,
      subscriptionRetryHours: 24,
      noShowReportHours: 48,
      reviewWindowDays: 14,
      uploadMaxBytes: 5 * 1024 * 1024,
      pendingFileTtlHours: 24,
      storageDriver: 'local',
      storageLocalDir: 'uploads',
      paymentProvider: 'demo',
      jobsIntervalSeconds: 60,
    });
  });

  it('refuses invalid values at startup', () => {
    expect(() => loadConfig({ ...env, COMMISSION_BPS: '20000' })).toThrow('COMMISSION_BPS');
    expect(() => loadConfig({ ...env, STORAGE_DRIVER: 's3' })).toThrow('STORAGE_DRIVER');
    expect(() => loadConfig({ ...env, JOBS_INTERVAL_SECONDS: '-1' })).toThrow('JOBS_INTERVAL_SECONDS');
  });
});
