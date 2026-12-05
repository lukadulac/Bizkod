import { beforeEach, describe, expect, it } from 'vitest';
import { addTime } from '../src/lib/clock.js';
import { createBooking, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';
import { uploadPhotos } from './supply.js';

const { api, app, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

async function completed() {
  const guide = await createUser('guide');
  const tourist = await createUser('tourist');
  const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 60 });
  const slot = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: -2 }) });
  const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'completed', now: addTime(clock.now(), { days: -1 }) });
  return { guide, tourist, booking, service };
}

describe('photos on Tourist reviews', () => {
  it('attaches photos, hides their URLs until the review is published, then serves them', async () => {
    const { guide, tourist, booking, service } = await completed();
    const photos = await uploadPhotos(app, tourist.auth, 2, 'review_photo');
    const res = await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 5, photoFileIds: photos }).expect(201);
    expect(res.body.review.photos).toEqual([]);
    expect(await prisma.reviewPhoto.count({ where: { reviewId: res.body.review.id } })).toBe(2);
    expect(await prisma.file.count({ where: { id: { in: photos }, status: 'ready' } })).toBe(2);
    await api().get(`/api/files/${photos[0]}`).expect(404);

    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', guide.auth).send({ rating: 4 }).expect(201);
    const list = await api().get(`/api/services/${service.id}/reviews`).expect(200);
    expect(list.body.reviews[0].photos.map((p: { id: string }) => p.id)).toEqual(photos);
    await api().get(list.body.reviews[0].photos[0].url).expect(200);
    await api().get(list.body.reviews[0].photos[0].thumbnailUrl).expect(200);
  });

  it('allows at most 5 photos, refuses them on a Guide review, and refuses someone else\'s file', async () => {
    const { guide, tourist, booking } = await completed();
    const six = await uploadPhotos(app, tourist.auth, 6, 'review_photo');
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 5, photoFileIds: six }).expect(400);

    const guidePhoto = await uploadPhotos(app, guide.auth, 1, 'review_photo');
    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', guide.auth).send({ rating: 5, photoFileIds: guidePhoto }).expect(400);

    await api().post(`/api/bookings/${booking.id}/reviews`).set('Authorization', tourist.auth).send({ rating: 5, photoFileIds: guidePhoto }).expect(404);
    // Nothing was created by the failed attempt.
    expect(await prisma.review.count({ where: { bookingId: booking.id } })).toBe(0);
  });
});
