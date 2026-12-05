import { beforeEach, describe, expect, it } from 'vitest';
import { createBooking, createProfile, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';
import { categoryIds } from './supply.js';

const { api, clock } = buildTestApp();
let barcelona: string;

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
  barcelona = await seededCityId('barcelona');
});

const ids = (body: { services: { id: string }[] }) => body.services.map((s) => s.id);

describe('GET /api/services', () => {
  it('returns only active Services of active Guides in the city, with the Guide block', async () => {
    const guide = await createUser('guide', { firstName: 'Nuria' });
    await createProfile(guide.user.id, { languages: ['ca', 'en'] });
    const { service: active } = await createService(guide.user.id, { status: 'active' });
    for (const status of ['draft', 'paused', 'archived'] as const) await createService(guide.user.id, { status });
    await createService(guide.user.id, { status: 'active', cityId: await seededCityId('madrid') });
    const gone = await createUser('guide', { deactivatedAt: new Date() });
    await createService(gone.user.id, { status: 'active' });

    const res = await api().get(`/api/services?cityId=${barcelona}`).expect(200);
    expect(ids(res.body)).toEqual([active.id]);
    expect(res.body.services[0].guide).toMatchObject({ firstName: 'Nuria', languages: ['ca', 'en'], rating: { average: null, count: 0 } });
    await api().get('/api/services').expect(400);
  });

  it('filters by categories, guests, price and map bounds', async () => {
    const { user } = await createUser('guide');
    const { service: food } = await createService(user.id, { status: 'active', categorySlugs: ['food-drink'], priceAmount: 2000, maxGuests: 2, latitude: 41.38, longitude: 2.17 });
    const { service: night } = await createService(user.id, { status: 'active', categorySlugs: ['nightlife'], priceAmount: 6000, maxGuests: 8, latitude: 41.45, longitude: 2.25 });

    const [nightlife] = await categoryIds('nightlife');
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&categoryIds=${nightlife}`)).body)).toEqual([night.id]);
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&guests=3`)).body)).toEqual([night.id]);
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&maxPrice=3000`)).body)).toEqual([food.id]);
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&minPrice=3000`)).body)).toEqual([night.id]);
    const box = 'north=41.40&south=41.35&east=2.20&west=2.10';
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&${box}`)).body)).toEqual([food.id]);
    await api().get(`/api/services?cityId=${barcelona}&north=41.4`).expect(400);
  });

  it('filters by a free Slot on a local date in the city time zone', async () => {
    const { user } = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service: lateNight } = await createService(user.id, { status: 'active', durationMinutes: 60 });
    const { service: booked } = await createService(user.id, { status: 'active', durationMinutes: 60 });
    // 23:30 UTC on the 9th is 00:30 on the 10th in Barcelona (UTC+1).
    await createSlot(lateNight.id, { startsAt: new Date('2030-03-09T23:30:00Z') });
    const taken = await createSlot(booked.id, { startsAt: new Date('2030-03-10T12:00:00Z') });
    await createBooking({ slotId: taken.id, touristId: tourist.user.id, now: clock.now() });

    expect(ids((await api().get(`/api/services?cityId=${barcelona}&date=2030-03-10`)).body)).toEqual([lateNight.id]);
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&date=2030-03-09`)).body)).toEqual([]);
  });

  it('sorts by rating, price and soonest free Slot', async () => {
    const { user } = await createUser('guide');
    const { service: a } = await createService(user.id, { status: 'active', priceAmount: 3000, ratingSum: 8, ratingCount: 2 });
    const { service: b } = await createService(user.id, { status: 'active', priceAmount: 1000, ratingSum: 5, ratingCount: 1 });
    const { service: c } = await createService(user.id, { status: 'active', priceAmount: 2000 });
    await createSlot(a.id, { startsAt: new Date('2030-03-20T10:00:00Z') });
    await createSlot(c.id, { startsAt: new Date('2030-03-06T10:00:00Z') });

    expect(ids((await api().get(`/api/services?cityId=${barcelona}&sort=rating`)).body)).toEqual([b.id, a.id, c.id]);
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&sort=price`)).body)).toEqual([b.id, c.id, a.id]);
    const soonest = await api().get(`/api/services?cityId=${barcelona}&sort=soonest`).expect(200);
    expect(ids(soonest.body)).toEqual([c.id, a.id, b.id]);
    expect(soonest.body.services[0].nextSlotAt).toBe('2030-03-06T10:00:00.000Z');
    expect(ids((await api().get(`/api/services?cityId=${barcelona}&sort=price&limit=1&offset=1`)).body)).toEqual([c.id]);
  });
});

describe('GET /api/guides', () => {
  it('lists Guides with active Services in the city, filtered by language and category, sorted by rating', async () => {
    const top = await createUser('guide');
    await createProfile(top.user.id, { languages: ['en', 'es'], ratingSum: 10, ratingCount: 2 });
    await createService(top.user.id, { status: 'active', categorySlugs: ['food-drink'] });
    await createService(top.user.id, { status: 'active', categorySlugs: ['nightlife'] });
    const mid = await createUser('guide');
    await createProfile(mid.user.id, { languages: ['de'], ratingSum: 4, ratingCount: 1 });
    await createService(mid.user.id, { status: 'active', categorySlugs: ['nightlife'] });
    const draftOnly = await createUser('guide');
    await createService(draftOnly.user.id);

    const all = await api().get(`/api/guides?cityId=${barcelona}`).expect(200);
    expect(all.body.guides.map((g: { id: string }) => g.id)).toEqual([top.user.id, mid.user.id]);
    expect(all.body.guides[0]).toMatchObject({ activeServicesCount: 2, rating: { average: 5, count: 2 } });

    expect((await api().get(`/api/guides?cityId=${barcelona}&language=de`)).body.guides.map((g: { id: string }) => g.id)).toEqual([mid.user.id]);
    const [food] = await categoryIds('food-drink');
    const byCategory = await api().get(`/api/guides?cityId=${barcelona}&categoryId=${food}`).expect(200);
    expect(byCategory.body.guides).toEqual([expect.objectContaining({ id: top.user.id, activeServicesCount: 1 })]);
    expect(JSON.stringify(all.body)).not.toContain('phone');
  });
});

describe('favorites', () => {
  it('adds and removes idempotently and marks Services that are no longer active', async () => {
    const { user } = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service: keep } = await createService(user.id, { status: 'active' });
    const { service: later } = await createService(user.id, { status: 'active' });
    const { service: draft } = await createService(user.id);

    await api().put(`/api/favorites/${keep.id}`).set('Authorization', tourist.auth).expect(204);
    await api().put(`/api/favorites/${keep.id}`).set('Authorization', tourist.auth).expect(204);
    await api().put(`/api/favorites/${later.id}`).set('Authorization', tourist.auth).expect(204);
    await api().put(`/api/favorites/${draft.id}`).set('Authorization', tourist.auth).expect(404);
    expect(await prisma.favorite.count()).toBe(2);

    await prisma.service.update({ where: { id: later.id }, data: { status: 'archived', archivedAt: clock.now() } });
    const res = await api().get('/api/favorites').set('Authorization', tourist.auth).expect(200);
    const byId = Object.fromEntries(res.body.favorites.map((f: { service: { id: string } }) => [f.service.id, f]));
    expect(byId[keep.id]).toMatchObject({ available: true, service: { title: keep.title, guide: { id: user.id } } });
    expect(byId[later.id]).toMatchObject({ available: false, note: expect.any(String) });

    await api().delete(`/api/favorites/${later.id}`).set('Authorization', tourist.auth).expect(204);
    await api().delete(`/api/favorites/${later.id}`).set('Authorization', tourist.auth).expect(204);
    expect(await prisma.favorite.count()).toBe(1);
  });

  it('is for Tourists only', async () => {
    const guide = await createUser('guide');
    await api().get('/api/favorites').set('Authorization', guide.auth).expect(403);
  });
});
