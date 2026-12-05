import { beforeEach, describe, expect, it } from 'vitest';
import { createBooking, createCard, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

const { api, clock } = buildTestApp();
let admin: Awaited<ReturnType<typeof createUser>>;

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
  admin = await createUser('admin');
});

const runJobs = async () => (await api().post('/api/admin/jobs/run').set('Authorization', admin.auth).expect(200)).body.jobs;
const visibleIds = async () => (await api().get(`/api/services?cityId=${await seededCityId()}`).expect(200)).body.services.map((s: { id: string }) => s.id);

/** An active Service whose subscription period ends at `clock.now() + 29 days`. */
async function activeService(card: 'success' | 'insufficient_funds' = 'success') {
  const guide = await createUser('guide');
  const paymentMethod = await createCard(guide.user.id, card);
  const { service, subscription } = await createService(guide.user.id, { status: 'active', withSubscription: true, now: clock.now() });
  await prisma.serviceSubscription.update({ where: { id: subscription!.id }, data: { paymentMethodId: paymentMethod.id } });
  return { guide, service, subscription: subscription!, periodEnd: subscription!.currentPeriodEnd };
}

describe('renewSubscriptions job', () => {
  it('renews a due subscription and advances the period; a second run changes nothing', async () => {
    const { subscription, periodEnd } = await activeService();
    clock.set(periodEnd);
    expect((await runJobs()).renewSubscriptions).toBe(1);
    const row = await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } });
    expect(row).toMatchObject({ status: 'active', currentPeriodStart: periodEnd });
    expect(row.currentPeriodEnd.toISOString()).toBe('2030-05-03T09:00:00.000Z');
    expect(row.nextChargeAt).toEqual(row.currentPeriodEnd);
    expect((await runJobs()).renewSubscriptions).toBe(0);
  });

  it('a failed renewal goes past_due and stays visible; after 3 days it expires and is archived', async () => {
    const { service, subscription, periodEnd } = await activeService('insufficient_funds');
    clock.set(periodEnd);
    await runJobs();
    let row = await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } });
    expect(row.status).toBe('past_due');
    expect(row.nextChargeAt!.getTime() - periodEnd.getTime()).toBe(24 * 3_600_000);
    expect(await visibleIds()).toContain(service.id);
    expect((await runJobs()).renewSubscriptions).toBe(0); // not due again yet

    for (let day = 1; day <= 2; day++) {
      clock.advance({ days: 1 });
      await runJobs();
      expect((await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } })).status).toBe('past_due');
    }
    clock.advance({ days: 1 });
    await runJobs();
    row = await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } });
    expect(row).toMatchObject({ status: 'expired', nextChargeAt: null });
    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).status).toBe('archived');
    expect(await visibleIds()).not.toContain(service.id);
    expect(await prisma.payment.count({ where: { subscriptionId: subscription.id, status: 'failed' } })).toBe(4);
  });

  it('a past-due retry that succeeds continues the period without free days', async () => {
    const { subscription, periodEnd } = await activeService('insufficient_funds');
    clock.set(periodEnd);
    await runJobs();
    const good = await createCard((await prisma.service.findUniqueOrThrow({ where: { id: subscription.serviceId } })).guideId, 'success');
    await prisma.serviceSubscription.update({ where: { id: subscription.id }, data: { paymentMethodId: good.id } });
    clock.advance({ days: 1 });
    await runJobs();
    const row = await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } });
    expect(row).toMatchObject({ status: 'active', currentPeriodStart: periodEnd });
  });

  it('a paused Service is archived at the end of the paid period', async () => {
    const { guide, service, subscription, periodEnd } = await activeService();
    await api().post(`/api/services/${service.id}/pause`).set('Authorization', guide.auth).expect(200);
    clock.set(new Date(periodEnd.getTime() - 1000));
    expect((await runJobs()).renewSubscriptions).toBe(0);
    clock.set(periodEnd);
    expect((await runJobs()).renewSubscriptions).toBe(1);
    expect(await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } })).toMatchObject({ status: 'canceled' });
    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).status).toBe('archived');
    expect(await prisma.payment.count({ where: { subscriptionId: subscription.id } })).toBe(1); // no renewal charge
  });
});

describe('POST /api/admin/services/:id/deactivate', () => {
  it('archives the Service and cancels its subscription; paid Bookings stay', async () => {
    const { service, subscription } = await activeService();
    const tourist = await createUser('tourist');
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'paid', now: clock.now() });

    const res = await api().post(`/api/admin/services/${service.id}/deactivate`).set('Authorization', admin.auth).expect(200);
    expect(res.body.service).toMatchObject({ status: 'archived', subscription: { status: 'canceled' } });
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('paid');
    expect((await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription.id } })).nextChargeAt).toBeNull();

    const guide = await createUser('guide');
    await api().post(`/api/admin/services/${service.id}/deactivate`).set('Authorization', guide.auth).expect(403);
  });
});
