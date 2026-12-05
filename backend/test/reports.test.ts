import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, clock } = buildTestApp();
let admin: Awaited<ReturnType<typeof createUser>>;

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
  admin = await createUser('admin');
});

async function completedBooking() {
  const guide = await createUser('guide');
  const tourist = await createUser('tourist');
  const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 60 });
  const slot = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: -2 }) });
  const { booking, payment } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'completed', now: addTime(clock.now(), { days: -1 }) });
  return { guide, tourist, service, booking, payment: payment!, slot };
}

const report = (auth: string, body: Record<string, unknown>) => api().post('/api/reports').set('Authorization', auth).send(body);

describe('POST /api/reports', () => {
  it('reports each target type', async () => {
    const { guide, tourist, service, booking } = await completedBooking();
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 1, comment: 'rude' }).expect(201);
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', guide.auth).send({ rating: 5 }).expect(201);
    const touristReview = await prisma.review.findFirstOrThrow({ where: { bookingId: booking.id, direction: 'tourist_to_guide' } });

    await report(tourist.auth, { reason: 'safety', targetUserId: guide.user.id, details: 'Aggressive' }).expect(201);
    await report(tourist.auth, { reason: 'fraud', targetServiceId: service.id }).expect(201);
    await report(guide.auth, { reason: 'inappropriate_content', targetReviewId: touristReview.id }).expect(201);
    const res = await report(guide.auth, { reason: 'other', targetBookingId: booking.id }).expect(201);
    expect(res.body.report).toMatchObject({ status: 'open', reason: 'other' });
    expect(await prisma.report.count()).toBe(4);
  });

  it('needs exactly one target, hides invisible targets and refuses no_show here', async () => {
    const { guide, tourist, booking } = await completedBooking();
    await report(tourist.auth, { reason: 'other' }).expect(400);
    await report(tourist.auth, { reason: 'other', targetUserId: guide.user.id, targetBookingId: booking.id }).expect(400);
    await report(tourist.auth, { reason: 'no_show', targetBookingId: booking.id }).expect(400);
    const stranger = await createUser('tourist');
    await report(stranger.auth, { reason: 'other', targetBookingId: booking.id }).expect(404);
    const { service: draft } = await createService(guide.user.id);
    await report(stranger.auth, { reason: 'other', targetServiceId: draft.id }).expect(404);
    await report(tourist.auth, { reason: 'other', targetUserId: tourist.user.id }).expect(400);
  });
});

describe('admin report handling', () => {
  it('lists open reports and resolves or dismisses them once, admin only', async () => {
    const { guide, tourist } = await completedBooking();
    const created = (await report(tourist.auth, { reason: 'safety', targetUserId: guide.user.id }).expect(201)).body.report;
    await api().get('/api/admin/reports').set('Authorization', guide.auth).expect(403);

    const list = await api().get('/api/admin/reports?status=open').set('Authorization', admin.auth).expect(200);
    expect(list.body.reports).toEqual([expect.objectContaining({ id: created.id, targetUser: expect.objectContaining({ id: guide.user.id }) })]);

    await api().post(`/api/admin/reports/${created.id}/resolve`).set('Authorization', admin.auth).send({}).expect(400);
    const res = await api().post(`/api/admin/reports/${created.id}/resolve`).set('Authorization', admin.auth).send({ adminNote: 'Warned the guide' }).expect(200);
    expect(res.body.report).toMatchObject({ status: 'resolved', adminNote: 'Warned the guide', resolvedBy: { id: admin.user.id } });
    await api().post(`/api/admin/reports/${created.id}/dismiss`).set('Authorization', admin.auth).send({ adminNote: 'again' }).expect(409);
  });

  it('dismissing a no-show puts the booking back to completed and reopens reviews', async () => {
    const { tourist, booking } = await completedBooking();
    await api().post(`/api/bookings/${booking.id}/no-show`).set('Authorization', tourist.auth).send({}).expect(200);
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 3 }).expect(409);
    const noShow = await prisma.report.findFirstOrThrow({ where: { targetBookingId: booking.id } });

    await api().post(`/api/admin/reports/${noShow.id}/dismiss`).set('Authorization', admin.auth).send({ adminNote: 'Guide sent photos of the meeting' }).expect(200);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('completed');
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 3 }).expect(201);
  });

  it('resolving a no-show with a refund keeps no_show and refunds the Tourist', async () => {
    const { tourist, booking, payment } = await completedBooking();
    await api().post(`/api/bookings/${booking.id}/no-show`).set('Authorization', tourist.auth).send({}).expect(200);
    const noShow = await prisma.report.findFirstOrThrow({ where: { targetBookingId: booking.id } });

    await api().post(`/api/admin/reports/${noShow.id}/resolve`).set('Authorization', admin.auth).send({ adminNote: 'Guide did not show', refund: true }).expect(200);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('no_show');
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('refunded');
    expect(await prisma.refund.findFirstOrThrow({ where: { paymentId: payment.id } })).toMatchObject({ initiatedBy: 'admin', status: 'succeeded' });
  });
});
