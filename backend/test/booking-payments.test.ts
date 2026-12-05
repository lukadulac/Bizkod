import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createCard, createProfile, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

async function pendingBooking(card: 'success' | 'insufficient_funds' = 'success') {
  const guide = await createUser('guide');
  await createProfile(guide.user.id, { contactComplete: true });
  const tourist = await createUser('tourist');
  const paymentMethod = await createCard(tourist.user.id, card);
  const { service } = await createService(guide.user.id, { status: 'active', now: clock.now() });
  const slot = await createSlot(service.id, { now: clock.now() });
  const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, paymentMethodId: paymentMethod.id, guestsCount: 2, now: clock.now() });
  return { guide, tourist, booking, slot, service };
}

describe('accept', () => {
  it('charges the card at once: paid, and both sides see the other\'s contact', async () => {
    const { guide, tourist, booking } = await pendingBooking();
    const res = await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', guide.auth).expect(200);
    expect(res.body).toMatchObject({ payment: { ok: true, failureCode: null }, booking: { status: 'paid', contact: { phone: '+491701234567' } } });
    const payment = await prisma.payment.findFirstOrThrow({ where: { bookingId: booking.id } });
    // 2 guests, one price per booking: the charge is the Service price.
    expect(payment).toMatchObject({ status: 'succeeded', amount: 3500, idempotencyKey: `booking:${booking.id}:attempt:1` });

    const asTourist = await api().get(`/api/bookings/${booking.id}`).set('Authorization', tourist.auth).expect(200);
    expect(asTourist.body.booking.contact).toEqual({ phone: '+34600123456', hasWhatsapp: true, hasViber: false, contactHours: '9-21 every day' });
  });

  it('a declined card: payment_failed with a 12 h deadline, then a retry with another card pays it (two rows)', async () => {
    const { guide, tourist, booking } = await pendingBooking('insufficient_funds');
    const res = await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', guide.auth).expect(200);
    expect(res.body).toMatchObject({ payment: { ok: false, failureCode: 'insufficient_funds' }, booking: { status: 'payment_failed', payBy: '2030-03-04T21:00:00.000Z', contact: null } });

    const same = await api().post(`/api/bookings/${booking.id}/pay`).set('Authorization', tourist.auth).send({}).expect(402);
    expect(same.body.error.details.failureCode).toBe('insufficient_funds');
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).payBy).toEqual(new Date('2030-03-04T21:00:00.000Z'));

    const good = await createCard(tourist.user.id, 'success');
    const paid = await api().post(`/api/bookings/${booking.id}/pay`).set('Authorization', tourist.auth).send({ paymentMethodId: good.id }).expect(200);
    expect(paid.body.booking).toMatchObject({ status: 'paid', paymentMethod: { id: good.id }, contact: { phone: '+34600123456' } });
    const rows = await prisma.payment.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: 'asc' } });
    expect(rows.map((p) => p.status)).toEqual(['failed', 'failed', 'succeeded']);
  });

  it('refuses a late accept, a wrong status and another Guide', async () => {
    const { guide, booking } = await pendingBooking();
    const other = await createUser('guide');
    await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', other.auth).expect(404);
    clock.advance({ hours: 24 });
    expect((await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', guide.auth).expect(409)).body.error.code).toBe('DEADLINE_PASSED');

    const { guide: g2, booking: b2 } = await pendingBooking();
    await prisma.booking.update({ where: { id: b2.id }, data: { status: 'declined', declinedAt: clock.now() } });
    expect((await api().post(`/api/bookings/${b2.id}/accept`).set('Authorization', g2.auth).expect(409)).body.error.code).toBe('INVALID_STATE');
  });

  it('refuses paying after pay_by', async () => {
    const { guide, tourist, booking } = await pendingBooking('insufficient_funds');
    await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', guide.auth).expect(200);
    clock.advance({ hours: 12 });
    await api().post(`/api/bookings/${booking.id}/pay`).set('Authorization', tourist.auth).send({}).expect(409);
  });
});

describe('decline and contact privacy', () => {
  it('decline frees the Slot for another Tourist', async () => {
    const { guide, booking, slot } = await pendingBooking();
    const res = await api().post(`/api/bookings/${booking.id}/decline`).set('Authorization', guide.auth).expect(200);
    expect(res.body.booking.status).toBe('declined');
    await api().post(`/api/bookings/${booking.id}/decline`).set('Authorization', guide.auth).expect(409);

    const next = await createUser('tourist');
    const card = await createCard(next.user.id);
    await api().post('/api/bookings').set('Authorization', next.auth).send({ slotId: slot.id, guestsCount: 1, touristPhone: '+491701111111', paymentMethodId: card.id }).expect(201);
  });

  it('contact is absent before payment, for third parties, and after the review window', async () => {
    const { guide, tourist, booking, slot } = await pendingBooking();
    expect((await api().get(`/api/bookings/${booking.id}`).set('Authorization', tourist.auth)).body.booking.contact).toBeNull();
    await api().post(`/api/bookings/${booking.id}/accept`).set('Authorization', guide.auth).expect(200);
    const stranger = await createUser('tourist');
    await api().get(`/api/bookings/${booking.id}`).set('Authorization', stranger.auth).expect(404);

    await prisma.booking.update({ where: { id: booking.id }, data: { status: 'completed', completedAt: slot.endsAt } });
    clock.set(addTime(slot.endsAt, { days: 13 }));
    expect((await api().get(`/api/bookings/${booking.id}`).set('Authorization', tourist.auth)).body.booking.contact).not.toBeNull();
    clock.set(addTime(slot.endsAt, { days: 14 }));
    expect((await api().get(`/api/bookings/${booking.id}`).set('Authorization', tourist.auth)).body.booking.contact).toBeNull();

    // Never on other endpoints.
    const list = await api().get('/api/bookings').set('Authorization', tourist.auth).expect(200);
    expect(JSON.stringify((await api().get(`/api/users/${guide.user.id}/profile`)).body)).not.toContain('+34600123456');
    expect(list.body.bookings[0].contact).toBeUndefined();
  });
});
