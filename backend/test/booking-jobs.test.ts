import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createCard, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, clock } = buildTestApp();
let admin: Awaited<ReturnType<typeof createUser>>;

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
  admin = await createUser('admin');
});

const runJobs = async () => (await api().post('/api/admin/jobs/run').set('Authorization', admin.auth).expect(200)).body.jobs;

async function booking(status: 'pending' | 'paid' = 'pending', startsAt = addTime(clock.now(), { days: 3 })) {
  const guide = await createUser('guide');
  const tourist = await createUser('tourist');
  const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 120 });
  const slot = await createSlot(service.id, { startsAt });
  const { booking: b } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status, now: clock.now() });
  return { guide, tourist, booking: b, slot, service };
}

describe('expireBookings', () => {
  it('expires an unanswered request after 24 h and frees the Slot', async () => {
    const { booking: b, service, slot } = await booking();
    clock.advance({ hours: 23, minutes: 59 });
    expect((await runJobs()).expireBookings).toBe(0);
    clock.advance({ minutes: 1 });
    expect((await runJobs()).expireBookings).toBe(1);
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ status: 'expired', canceledBy: null });
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).expiredAt).not.toBeNull();
    const free = await api().get(`/api/services/${service.id}/slots`).expect(200);
    expect(free.body.slots.map((s: { id: string }) => s.id)).toContain(slot.id);
    expect((await runJobs()).expireBookings).toBe(0);
  });

  it('expires a failed payment after 12 h', async () => {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    await createCard(tourist.user.id, 'insufficient_funds');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking: b } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, now: clock.now() });
    await api().post(`/api/bookings/${b.id}/accept`).set('Authorization', guide.auth).expect(200);

    clock.advance({ hours: 11 });
    expect((await runJobs()).expireBookings).toBe(0);
    clock.advance({ hours: 1 });
    expect((await runJobs()).expireBookings).toBe(1);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe('expired');
  });
});

describe('completeBookings', () => {
  it('marks a paid booking completed once its Slot has ended', async () => {
    const { booking: b, slot } = await booking('paid');
    clock.set(addTime(slot.endsAt, { minutes: -1 }));
    expect((await runJobs()).completeBookings).toBe(0);
    clock.set(slot.endsAt);
    expect((await runJobs()).completeBookings).toBe(1);
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(row.status).toBe('completed');
    expect(row.completedAt).toEqual(slot.endsAt);
    expect((await runJobs()).completeBookings).toBe(0);
  });
});

describe('POST /api/bookings/:id/no-show', () => {
  it('within 48 h after the end: no_show and a report for the Admin', async () => {
    const { tourist, booking: b, slot } = await booking('paid');
    clock.set(slot.endsAt);
    await runJobs();
    await api().post(`/api/bookings/${b.id}/no-show`).set('Authorization', tourist.auth).send({ details: 'Nobody came' }).expect(200);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe('no_show');
    expect(await prisma.report.findFirstOrThrow({ where: { targetBookingId: b.id } })).toMatchObject({ reason: 'no_show', reporterId: tourist.user.id, status: 'open', details: 'Nobody came' });
    await api().post(`/api/bookings/${b.id}/no-show`).set('Authorization', tourist.auth).send({}).expect(409);
  });

  it('after 48 h: DEADLINE_PASSED; before completion: INVALID_STATE', async () => {
    const { guide, booking: b, slot } = await booking('paid');
    await api().post(`/api/bookings/${b.id}/no-show`).set('Authorization', guide.auth).send({}).expect(409);
    clock.set(slot.endsAt);
    await runJobs();
    clock.set(addTime(slot.endsAt, { hours: 48 }));
    const res = await api().post(`/api/bookings/${b.id}/no-show`).set('Authorization', guide.auth).send({}).expect(409);
    expect(res.body.error.code).toBe('DEADLINE_PASSED');
  });
});
