import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createCard, createProfile, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

async function setup({ priceAmount = 3500, maxGuests = 4 } = {}) {
  const guide = await createUser('guide');
  await createProfile(guide.user.id, { contactComplete: true });
  const tourist = await createUser('tourist');
  const card = await createCard(tourist.user.id);
  const { service } = await createService(guide.user.id, { status: 'active', withSubscription: true, priceAmount, maxGuests, now: clock.now() });
  const slot = await createSlot(service.id, { now: clock.now() });
  return { guide, tourist, card, service, slot };
}

const reserve = (auth: string, body: Record<string, unknown>) => api().post('/api/bookings').set('Authorization', auth).send(body);

describe('POST /api/bookings', () => {
  it('reserves a free Slot as pending, copies the price and charges nothing', async () => {
    const { tourist, card, slot } = await setup({ priceAmount: 3335 });
    const res = await reserve(tourist.auth, { slotId: slot.id, guestsCount: 3, touristPhone: '+491701234567', paymentMethodId: card.id }).expect(201);
    expect(res.body.booking).toMatchObject({
      status: 'pending',
      myRole: 'tourist',
      unitPriceAmount: 3335,
      totalAmount: 3335, // one price per booking: 3 guests pay the same as 1
      contact: null,
      respondBy: '2030-03-05T09:00:00.000Z',
      paymentMethod: { id: card.id, last4: '4242' },
    });
    expect(res.body.booking.platformFeeAmount).toBeUndefined(); // the Tourist sees the total only
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.booking.id } });
    expect(row).toMatchObject({ commissionBps: 1000, platformFeeAmount: 334 }); // 333.5 rounds half up
    expect(await prisma.payment.count({ where: { purpose: 'booking' } })).toBe(0);
  });

  it("takes the phone from the Tourist's profile when none is sent, and refuses without one", async () => {
    const { tourist, card, slot } = await setup();
    const body = { slotId: slot.id, guestsCount: 1, paymentMethodId: card.id };
    const missing = await reserve(tourist.auth, body).expect(400);
    expect(missing.body.error.details.touristPhone).toBeDefined();

    await prisma.profile.upsert({ where: { userId: tourist.user.id }, create: { userId: tourist.user.id, phone: '+381601234567' }, update: { phone: '+381601234567' } });
    const res = await reserve(tourist.auth, body).expect(201);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: res.body.booking.id } })).touristPhone).toBe('+381601234567');
  });

  it('caps respond_by at the slot start', async () => {
    const { tourist, card, service } = await setup();
    const soon = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: 5 }) });
    const res = await reserve(tourist.auth, { slotId: soon.id, guestsCount: 1, touristPhone: '+491701234567', paymentMethodId: card.id }).expect(201);
    expect(res.body.booking.respondBy).toBe(soon.startsAt.toISOString());
  });

  it('refuses: taken slot, too soon, removed slot, inactive Service, too many guests, bad phone, someone else\'s card', async () => {
    const { tourist, card, service, slot, guide } = await setup({ maxGuests: 2 });
    const body = { slotId: slot.id, guestsCount: 1, touristPhone: '+491701234567', paymentMethodId: card.id };
    expect((await reserve(tourist.auth, { ...body, guestsCount: 3 }).expect(400)).body.error.details.guestsCount).toBeDefined();
    await reserve(tourist.auth, { ...body, touristPhone: '0170123' }).expect(400);

    const other = await createUser('tourist');
    await reserve(other.auth, body).expect(404); // card belongs to `tourist`

    const soon = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: 1 }) });
    expect((await reserve(tourist.auth, { ...body, slotId: soon.id }).expect(409)).body.error.code).toBe('DEADLINE_PASSED');

    const removed = await createSlot(service.id, { now: clock.now() });
    await prisma.serviceSlot.update({ where: { id: removed.id }, data: { removedAt: clock.now() } });
    await reserve(tourist.auth, { ...body, slotId: removed.id }).expect(404);

    const { service: draft } = await createService(guide.user.id);
    const draftSlot = await createSlot(draft.id, { now: clock.now() });
    await reserve(tourist.auth, { ...body, slotId: draftSlot.id }).expect(404);

    await reserve(tourist.auth, body).expect(201);
    const otherCard = await createCard(other.user.id);
    const taken = await reserve(other.auth, { ...body, paymentMethodId: otherCard.id }).expect(409);
    expect(taken.body.error.code).toBe('SLOT_TAKEN');
    await reserve(guide.auth, body).expect(403);
  });

  it('lets exactly one of two simultaneous reservations through', async () => {
    const { slot } = await setup();
    const tourists = await Promise.all([createUser('tourist'), createUser('tourist'), createUser('tourist')]);
    const cards = await Promise.all(tourists.map((t) => createCard(t.user.id)));
    const results = await Promise.all(
      tourists.map((t, i) => reserve(t.auth, { slotId: slot.id, guestsCount: 1, touristPhone: '+491701234567', paymentMethodId: cards[i]!.id })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'SLOT_TAKEN')).toBe(true);
  });
});

describe('viewing bookings', () => {
  it('lists the caller\'s bookings by role and status, newest first', async () => {
    const { tourist, guide, service } = await setup();
    const s1 = await createSlot(service.id, { now: clock.now() });
    const s2 = await createSlot(service.id, { now: clock.now() });
    const { booking: first } = await createBooking({ slotId: s1.id, touristId: tourist.user.id, now: clock.now() });
    clock.advance({ minutes: 5 });
    const { booking: second } = await createBooking({ slotId: s2.id, touristId: tourist.user.id, status: 'paid', now: clock.now() });
    await prisma.booking.update({ where: { id: second.id }, data: { createdAt: clock.now() } });

    const mine = await api().get('/api/bookings').set('Authorization', tourist.auth).expect(200);
    expect(mine.body.bookings.map((b: { id: string }) => b.id)).toEqual([second.id, first.id]);
    const paid = await api().get('/api/bookings?status=paid').set('Authorization', tourist.auth).expect(200);
    expect(paid.body.bookings.map((b: { id: string }) => b.id)).toEqual([second.id]);
    const asGuide = await api().get('/api/bookings?role=guide').set('Authorization', guide.auth).expect(200);
    expect(asGuide.body.total).toBe(2);
    expect(asGuide.body.bookings[0]).toMatchObject({ myRole: 'guide', guideAmount: 3150 });
  });

  it('shows a request to the Guide with the Tourist\'s rating and published guide reviews; 404 for third parties', async () => {
    const { tourist, guide, slot } = await setup();
    await createProfile(tourist.user.id, { ratingSum: 9, ratingCount: 2, languages: ['de'] });
    // A published review another Guide wrote about this Tourist.
    const pastGuide = await createUser('guide');
    const { service: past } = await createService(pastGuide.user.id, { status: 'active' });
    const pastSlot = await createSlot(past.id, { startsAt: addTime(clock.now(), { days: -10 }) });
    const { booking: old } = await createBooking({ slotId: pastSlot.id, touristId: tourist.user.id, status: 'completed', now: addTime(clock.now(), { days: -12 }) });
    await prisma.review.create({
      data: { bookingId: old.id, serviceId: past.id, authorId: pastGuide.user.id, subjectId: tourist.user.id, direction: 'guide_to_tourist', rating: 5, comment: 'Lovely guest', publishedAt: clock.now() },
    });
    await prisma.review.create({
      data: { bookingId: old.id, serviceId: past.id, authorId: tourist.user.id, subjectId: pastGuide.user.id, direction: 'tourist_to_guide', rating: 4 },
    });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, now: clock.now() });

    const res = await api().get(`/api/bookings/${booking.id}`).set('Authorization', guide.auth).expect(200);
    expect(res.body.booking.tourist).toMatchObject({ id: tourist.user.id, languages: ['de'], rating: { average: 4.5, count: 2 } });
    expect(res.body.booking.tourist.reviews).toEqual([expect.objectContaining({ rating: 5, comment: 'Lovely guest', author: expect.objectContaining({ id: pastGuide.user.id }) })]);
    expect(res.body.booking.contact).toBeNull();

    const own = await api().get(`/api/bookings/${booking.id}`).set('Authorization', tourist.auth).expect(200);
    expect(own.body.booking.tourist.reviews).toBeUndefined();

    const stranger = await createUser('tourist');
    await api().get(`/api/bookings/${booking.id}`).set('Authorization', stranger.auth).expect(404);
    await api().get(`/api/bookings/${booking.id}`).set('Authorization', pastGuide.auth).expect(404);
  });
});
