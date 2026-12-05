import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

const { api, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

describe('POST /api/services/:id/slots', () => {
  it('creates weekly repeats at the same local time across a DST change', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id, { durationMinutes: 120 });
    // 18:00 in Barcelona (UTC+1 in winter). Spain moves to UTC+2 on 2030-03-31.
    const res = await api()
      .post(`/api/services/${service.id}/slots`)
      .set('Authorization', auth)
      .send({ startsAt: '2030-03-15T17:00:00.000Z', repeatWeeks: 4 })
      .expect(201);
    expect(res.body.slots.map((s: { startsAt: string }) => s.startsAt)).toEqual([
      '2030-03-15T17:00:00.000Z',
      '2030-03-22T17:00:00.000Z',
      '2030-03-29T17:00:00.000Z',
      '2030-04-05T16:00:00.000Z',
    ]);
    expect(res.body.slots[0].endsAt).toBe('2030-03-15T19:00:00.000Z');
  });

  it('creates several start times on one day in one request, each with its weekly repeats', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id, { durationMinutes: 60 });
    const res = await api()
      .post(`/api/services/${service.id}/slots`)
      .set('Authorization', auth)
      .send({ startsAt: ['2030-03-15T13:00:00.000Z', '2030-03-15T09:00:00.000Z'], repeatWeeks: 2 })
      .expect(201);
    expect(res.body.slots.map((s: { startsAt: string }) => s.startsAt)).toEqual([
      '2030-03-15T09:00:00.000Z',
      '2030-03-15T13:00:00.000Z',
      '2030-03-22T09:00:00.000Z',
      '2030-03-22T13:00:00.000Z',
    ]);
  });

  it('refuses duplicate or overlapping start times in one request', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id, { durationMinutes: 120 });
    const send = (startsAt: string[]) => api().post(`/api/services/${service.id}/slots`).set('Authorization', auth).send({ startsAt });
    await send(['2030-03-15T09:00:00Z', '2030-03-15T09:00:00Z']).expect(400);
    expect((await send(['2030-03-15T09:00:00Z', '2030-03-15T10:00:00Z']).expect(409)).body.error.code).toBe('SLOT_OVERLAP');
    expect(await prisma.serviceSlot.count({ where: { serviceId: service.id } })).toBe(0);
  });

  it('refuses past starts, archived Services, other Guides and too many slots', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id);
    await api().post(`/api/services/${service.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-03-01T10:00:00Z' }).expect(400);
    await api().post(`/api/services/${service.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-04-01T10:00:00Z', repeatWeeks: 13 }).expect(400);

    const { service: archived } = await createService(user.id, { status: 'archived' });
    await api().post(`/api/services/${archived.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-04-01T10:00:00Z' }).expect(409);

    const other = await createUser('guide');
    await api().post(`/api/services/${service.id}/slots`).set('Authorization', other.auth).send({ startsAt: '2030-04-01T10:00:00Z' }).expect(404);

    await prisma.serviceSlot.createMany({
      data: Array.from({ length: 199 }, (_, i) => ({
        serviceId: service.id,
        guideId: user.id,
        startsAt: addTime(clock.now(), { days: 100, hours: i * 4 }),
        endsAt: addTime(clock.now(), { days: 100, hours: i * 4 + 3 }),
      })),
    });
    const res = await api().post(`/api/services/${service.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-03-10T10:00:00Z', repeatWeeks: 2 }).expect(409);
    expect(res.body.error.code).toBe('LIMIT_REACHED');
  });

  it('refuses an overlap with another Service of the same Guide, as a whole', async () => {
    const { user, auth } = await createUser('guide');
    const { service: a } = await createService(user.id, { durationMinutes: 180 });
    const { service: b } = await createService(user.id, { durationMinutes: 60 });
    await api().post(`/api/services/${a.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-03-22T10:00:00Z' }).expect(201);

    // Week 1 is free, week 2 overlaps 10:00-13:00 of Service A: nothing is created.
    const res = await api().post(`/api/services/${b.id}/slots`).set('Authorization', auth).send({ startsAt: '2030-03-15T12:00:00Z', repeatWeeks: 2 }).expect(409);
    expect(res.body.error.code).toBe('SLOT_OVERLAP');
    expect(await prisma.serviceSlot.count({ where: { serviceId: b.id } })).toBe(0);

    // Another Guide at the same time is fine.
    const other = await createUser('guide');
    const { service: c } = await createService(other.user.id);
    await api().post(`/api/services/${c.id}/slots`).set('Authorization', other.auth).send({ startsAt: '2030-03-22T10:00:00Z' }).expect(201);
  });
});

describe('DELETE /api/slots/:id', () => {
  it('removes a free slot (the row stays) and refuses one with a live Booking', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id, { status: 'active' });
    const free = await createSlot(service.id, { now: clock.now() });
    await api().delete(`/api/slots/${free.id}`).set('Authorization', auth).expect(204);
    expect((await prisma.serviceSlot.findUniqueOrThrow({ where: { id: free.id } })).removedAt).not.toBeNull();
    await api().delete(`/api/slots/${free.id}`).set('Authorization', auth).expect(204);

    const tourist = await createUser('tourist');
    for (const status of ['pending', 'payment_failed', 'paid'] as const) {
      const slot = await createSlot(service.id, { now: clock.now() });
      await createBooking({ slotId: slot.id, touristId: tourist.user.id, status, now: clock.now() });
      const res = await api().delete(`/api/slots/${slot.id}`).set('Authorization', auth).expect(409);
      expect(res.body.error.code).toBe('SLOT_HAS_BOOKING');
    }
    const declinedSlot = await createSlot(service.id, { now: clock.now() });
    await createBooking({ slotId: declinedSlot.id, touristId: tourist.user.id, status: 'declined', now: clock.now() });
    await api().delete(`/api/slots/${declinedSlot.id}`).set('Authorization', auth).expect(204);

    const other = await createUser('guide');
    await api().delete(`/api/slots/${declinedSlot.id}`).set('Authorization', other.auth).expect(404);
  });
});

describe('GET /api/services/:id/slots', () => {
  it('lists only free slots, using the lead time from the clock', async () => {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 60, cityId: await seededCityId() });
    const now = clock.now();
    const soon = await createSlot(service.id, { startsAt: addTime(now, { hours: 1 }) });
    const later = await createSlot(service.id, { startsAt: addTime(now, { hours: 3 }) });
    const booked = await createSlot(service.id, { startsAt: addTime(now, { hours: 5 }) });
    const removed = await createSlot(service.id, { startsAt: addTime(now, { hours: 7 }) });
    const declined = await createSlot(service.id, { startsAt: addTime(now, { hours: 9 }) });
    await createBooking({ slotId: booked.id, touristId: tourist.user.id, now });
    await createBooking({ slotId: declined.id, touristId: tourist.user.id, status: 'declined', now });
    await prisma.serviceSlot.update({ where: { id: removed.id }, data: { removedAt: now } });

    const res = await api().get(`/api/services/${service.id}/slots`).expect(200);
    expect(res.body.slots.map((s: { id: string }) => s.id)).toEqual([later.id, declined.id]);
    expect(soon.id).toBeDefined();

    clock.advance({ hours: 1, minutes: 1 }); // `later` now starts in under 2 hours
    const after = await api().get(`/api/services/${service.id}/slots`).expect(200);
    expect(after.body.slots.map((s: { id: string }) => s.id)).toEqual([declined.id]);

    const manage = await api().get(`/api/services/${service.id}/slots?view=manage`).set('Authorization', guide.auth).expect(200);
    expect(manage.body.slots.find((s: { id: string }) => s.id === booked.id).booking).toMatchObject({ status: 'pending' });
    await api().get(`/api/services/${service.id}/slots?view=manage`).set('Authorization', tourist.auth).expect(404);
  });

  it('is 404 for a draft Service unless it is the owner', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id);
    await api().get(`/api/services/${service.id}/slots`).expect(404);
    await api().get(`/api/services/${service.id}/slots`).set('Authorization', auth).expect(200);
  });
});
