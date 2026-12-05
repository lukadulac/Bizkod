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

const runJobs = async () => (await api().post('/api/admin/jobs/run').set('Authorization', admin.auth).expect(200)).body.jobs;

/** A completed booking whose slot ended an hour ago. */
async function completed() {
  const guide = await createUser('guide');
  const tourist = await createUser('tourist');
  const { service } = await createService(guide.user.id, { status: 'active', durationMinutes: 120 });
  const slot = await createSlot(service.id, { startsAt: addTime(clock.now(), { hours: -3 }) });
  const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'completed', now: addTime(clock.now(), { days: -2 }) });
  return { guide, tourist, booking, service, slot };
}

const review = (auth: string, bookingId: string, body: Record<string, unknown>) => api().post(`/api/bookings/${bookingId}/reviews`).set('Authorization', auth).send(body);

describe('writing reviews', () => {
  it('is refused before completion and for a no-show', async () => {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id, { now: clock.now() });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'paid', now: clock.now() });
    expect((await review(tourist.auth, booking.id, { rating: 5 }).expect(409)).body.error.code).toBe('INVALID_STATE');

    const done = await completed();
    await prisma.booking.update({ where: { id: done.booking.id }, data: { status: 'no_show', noShowAt: clock.now() } });
    await review(done.tourist.auth, done.booking.id, { rating: 1 }).expect(409);
  });

  it('stays blind until both sides write, then both publish and ratings update once', async () => {
    const { guide, tourist, booking, service } = await completed();
    const first = await review(tourist.auth, booking.id, { rating: 4, comment: 'Great tapas' }).expect(201);
    expect(first.body.review).toMatchObject({ direction: 'tourist_to_guide', subjectId: guide.user.id, publishedAt: null });

    // Hidden from everyone but its author.
    expect((await api().get(`/api/users/${guide.user.id}/reviews`)).body.reviews).toHaveLength(0);
    expect((await api().get(`/api/users/${guide.user.id}/reviews`).set('Authorization', tourist.auth)).body.reviews).toHaveLength(1);
    const guideView = await api().get(`/api/bookings/${booking.id}`).set('Authorization', guide.auth).expect(200);
    expect(guideView.body.booking.review).toMatchObject({ canReview: true, theirs: null, theirsWritten: true });

    await review(tourist.auth, booking.id, { rating: 5 }).expect(409);
    await review(guide.auth, booking.id, { rating: 5, comment: 'On time and kind' }).expect(201);

    const reviews = await prisma.review.findMany({ where: { bookingId: booking.id } });
    expect(reviews.every((r) => r.publishedAt)).toBe(true);
    expect(await prisma.profile.findUniqueOrThrow({ where: { userId: guide.user.id } })).toMatchObject({ ratingSum: 4, ratingCount: 1 });
    expect(await prisma.profile.findUniqueOrThrow({ where: { userId: tourist.user.id } })).toMatchObject({ ratingSum: 5, ratingCount: 1 });
    expect(await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).toMatchObject({ ratingSum: 4, ratingCount: 1 });

    const servicePage = await api().get(`/api/services/${service.id}/reviews`).expect(200);
    expect(servicePage.body.reviews).toEqual([expect.objectContaining({ rating: 4, comment: 'Great tapas' })]);
    expect((await runJobs()).publishDueReviews).toBe(0);
  });

  it('the job publishes a lone review after 14 days; writing later is refused', async () => {
    const { guide, tourist, booking, slot } = await completed();
    await review(tourist.auth, booking.id, { rating: 3 }).expect(201);
    clock.set(addTime(slot.endsAt, { days: 14, minutes: -1 }));
    expect((await runJobs()).publishDueReviews).toBe(0);
    clock.set(addTime(slot.endsAt, { days: 14 }));
    expect((await runJobs()).publishDueReviews).toBe(1);
    expect((await api().get(`/api/users/${guide.user.id}/reviews`)).body.reviews).toHaveLength(1);
    expect(await prisma.profile.findUniqueOrThrow({ where: { userId: guide.user.id } })).toMatchObject({ ratingSum: 3, ratingCount: 1 });
    expect((await runJobs()).publishDueReviews).toBe(0);
    expect((await review(guide.auth, booking.id, { rating: 5 }).expect(409)).body.error.code).toBe('DEADLINE_PASSED');
  });

  it('validates the rating and the participant', async () => {
    const { tourist, booking } = await completed();
    await review(tourist.auth, booking.id, { rating: 6 }).expect(400);
    await review(tourist.auth, booking.id, { rating: 3, comment: 'x'.repeat(2001) }).expect(400);
    const stranger = await createUser('tourist');
    await review(stranger.auth, booking.id, { rating: 3 }).expect(404);
  });
});

describe('who sees reviews about a Tourist', () => {
  it('Guide reviews of a Tourist: visible to Guides and that Tourist, not to other Tourists', async () => {
    const { guide, tourist, booking } = await completed();
    await review(guide.auth, booking.id, { rating: 2, comment: 'Late' }).expect(201);
    await review(tourist.auth, booking.id, { rating: 5 }).expect(201);

    const otherTourist = await createUser('tourist');
    const otherGuide = await createUser('guide');
    const path = `/api/users/${tourist.user.id}/reviews`;
    expect((await api().get(path)).body.reviews).toHaveLength(0);
    expect((await api().get(path).set('Authorization', otherTourist.auth)).body.reviews).toHaveLength(0);
    expect((await api().get(path).set('Authorization', otherGuide.auth)).body.reviews).toEqual([expect.objectContaining({ comment: 'Late' })]);
    expect((await api().get(path).set('Authorization', tourist.auth)).body.reviews).toHaveLength(1);
  });
});
