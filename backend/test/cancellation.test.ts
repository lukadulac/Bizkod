import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

/** A paid booking whose slot starts `hoursAhead` hours from now. */
async function paidBooking(hoursAhead: number) {
  const guide = await createUser('guide');
  const tourist = await createUser('tourist');
  const { service } = await createService(guide.user.id, { status: 'active' });
  const slot = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: hoursAhead }) });
  const { booking, payment } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'paid', now: clock.now() });
  return { guide, tourist, booking, payment: payment!, slot };
}

const cancel = (auth: string, id: string, reason?: string) => api().post(`/api/bookings/${id}/cancel`).set('Authorization', auth).send(reason ? { reason } : {});

describe('POST /api/bookings/:id/cancel', () => {
  it('Tourist 49 h before the start: canceled with a full refund', async () => {
    const { tourist, booking, payment } = await paidBooking(49);
    const res = await cancel(tourist.auth, booking.id, 'Flight changed').expect(200);
    expect(res.body).toMatchObject({ refunded: true, booking: { status: 'canceled', canceledBy: 'tourist', cancelReason: 'Flight changed' } });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('refunded');
    expect(await prisma.refund.findFirst({ where: { paymentId: payment.id } })).toMatchObject({ status: 'succeeded', amount: payment.amount, initiatedBy: 'tourist' });
  });

  it('Tourist 47 h before the start: canceled without a refund', async () => {
    const { tourist, booking, payment } = await paidBooking(47);
    const res = await cancel(tourist.auth, booking.id).expect(200);
    expect(res.body).toMatchObject({ refunded: false, booking: { status: 'canceled' } });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('succeeded');
    expect(await prisma.refund.count()).toBe(0);
  });

  it('Guide at any time: canceled with a full refund, canceled_by guide', async () => {
    const { guide, booking, payment } = await paidBooking(3);
    const res = await cancel(guide.auth, booking.id).expect(200);
    expect(res.body).toMatchObject({ refunded: true, booking: { status: 'canceled', canceledBy: 'guide' } });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('refunded');
  });

  it('before payment: canceled with no payment action; the Slot is free again; other statuses refused', async () => {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, now: clock.now() });
    await cancel(tourist.auth, booking.id).expect(200);
    expect(await prisma.refund.count()).toBe(0);
    await cancel(tourist.auth, booking.id).expect(409);
    const slots = await api().get(`/api/services/${service.id}/slots`).expect(200);
    expect(slots.body.slots.map((s: { id: string }) => s.id)).toContain(slot.id);

    const failedSlot = await createSlot(service.id, { now: clock.now() });
    const { booking: failed } = await createBooking({ slotId: failedSlot.id, touristId: tourist.user.id, status: 'payment_failed', now: clock.now() });
    await cancel(guide.auth, failed.id).expect(200);

    const stranger = await createUser('tourist');
    await cancel(stranger.auth, failed.id).expect(404);
  });
});

describe('GET /api/guides/me/earnings', () => {
  it('counts paid bookings after commission and refunded ones as 0', async () => {
    const { guide, booking: paid } = await paidBooking(72);
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: 96 }) });
    const { booking: refunded } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'paid', guestsCount: 2, now: clock.now() });
    await cancel(guide.auth, refunded.id).expect(200);
    const pendingSlot = await createSlot(service.id, { now: clock.now() });
    await createBooking({ slotId: pendingSlot.id, touristId: tourist.user.id, now: clock.now() });

    const res = await api().get('/api/guides/me/earnings').set('Authorization', guide.auth).expect(200);
    expect(res.body.totalNetAmount).toBe(3150);
    const byId = Object.fromEntries(res.body.bookings.map((b: { bookingId: string }) => [b.bookingId, b]));
    expect(byId[paid.id]).toMatchObject({ totalAmount: 3500, platformFeeAmount: 350, netAmount: 3150, refunded: false });
    expect(byId[refunded.id]).toMatchObject({ netAmount: 0, refunded: true });
    expect(res.body.bookings).toHaveLength(2);
  });
});
