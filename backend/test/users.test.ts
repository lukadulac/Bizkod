import { beforeEach, describe, expect, it } from 'vitest';
import { createBooking, createProfile, createService, createSlot, createUser, FACTORY_PASSWORD } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

const { api, clock } = buildTestApp();
let admin: Awaited<ReturnType<typeof createUser>>;

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
  admin = await createUser('admin');
});

const deactivate = (id: string) => api().post(`/api/admin/users/${id}/deactivate`).set('Authorization', admin.auth);

describe('POST /api/admin/users/:id/deactivate', () => {
  it('a Guide: logged out, Services archived, future paid booking canceled with a refund', async () => {
    const guide = await createUser('guide');
    await createProfile(guide.user.id, { contactComplete: true });
    const tourist = await createUser('tourist');
    const { service, subscription } = await createService(guide.user.id, { status: 'active', withSubscription: true, now: clock.now() });
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking, payment } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'paid', now: clock.now() });
    const login = await api().post('/api/auth/login').send({ email: guide.user.email, password: FACTORY_PASSWORD }).expect(200);

    const res = await deactivate(guide.user.id).expect(200);
    expect(res.body).toMatchObject({ userId: guide.user.id, canceledBookings: 1 });

    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).status).toBe('archived');
    expect((await prisma.serviceSubscription.findUniqueOrThrow({ where: { id: subscription!.id } })).status).toBe('canceled');
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ status: 'canceled', canceledBy: 'admin' });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment!.id } })).status).toBe('refunded');
    expect(await prisma.refreshToken.count({ where: { userId: guide.user.id } })).toBe(0);

    await api().post('/api/auth/login').send({ email: guide.user.email, password: FACTORY_PASSWORD }).expect(401);
    await api().post('/api/auth/refresh').send({ refreshToken: login.body.refreshToken }).expect(401);
    await api().get(`/api/users/${guide.user.id}/profile`).expect(404);
    expect((await api().get(`/api/services?cityId=${await seededCityId()}`)).body.services).toHaveLength(0);
    expect((await api().get(`/api/guides?cityId=${await seededCityId()}`)).body.guides).toHaveLength(0);
  });

  it('a Tourist: future pending booking canceled; past bookings stay', async () => {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 60 });
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, now: clock.now() });
    const pastSlot = await createSlot(service.id, { startsAt: new Date('2030-03-01T10:00:00Z') });
    const { booking: past } = await createBooking({ slotId: pastSlot.id, touristId: tourist.user.id, status: 'completed', now: new Date('2030-02-27T10:00:00Z') });

    await deactivate(tourist.user.id).expect(200);
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ status: 'canceled', canceledBy: 'admin' });
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: past.id } })).status).toBe('completed');
    await api().post('/api/auth/login').send({ email: tourist.user.email, password: FACTORY_PASSWORD }).expect(401);
  });

  it('refuses an Admin or an already deactivated user, and non-admins', async () => {
    const other = await createUser('admin');
    await deactivate(other.user.id).expect(409);
    const tourist = await createUser('tourist');
    await deactivate(tourist.user.id).expect(200);
    await deactivate(tourist.user.id).expect(409);
    await api().post(`/api/admin/users/${tourist.user.id}/deactivate`).set('Authorization', (await createUser('guide')).auth).expect(403);
    const list = await api().get(`/api/admin/users?query=${encodeURIComponent(tourist.user.email)}`).set('Authorization', admin.auth).expect(200);
    expect(list.body.users[0]).toMatchObject({ id: tourist.user.id, deactivatedAt: expect.any(String) });
  });
});
