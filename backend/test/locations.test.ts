import { beforeEach, describe, expect, it } from 'vitest';
import { createPendingCity, createService, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

const { api } = buildTestApp();

beforeEach(resetDb);

describe('reference data', () => {
  it('lists countries and active categories in order, publicly', async () => {
    const countries = await api().get('/api/countries').expect(200);
    expect(countries.body.countries.map((c: { code: string }) => c.code)).toContain('ES');

    const res = await api().get('/api/categories').expect(200);
    expect(res.body.categories[0]).toMatchObject({ slug: 'food-drink', kind: 'theme', icon: 'utensils' });
    expect(res.body.categories.every((c: { color: string }) => /^#[0-9A-F]{6}$/.test(c.color))).toBe(true);
    expect(res.body.categories.some((c: { kind: string }) => c.kind === 'audience')).toBe(true);
  });
});

describe('GET /api/cities', () => {
  it('returns approved cities filtered by query and country', async () => {
    const res = await api().get('/api/cities?query=barc&countryCode=es').expect(200);
    expect(res.body.cities).toHaveLength(1);
    expect(res.body.cities[0]).toMatchObject({ slug: 'barcelona', country: { code: 'ES' }, status: 'approved' });
  });

  it('shows a pending city only to the Guide who proposed it', async () => {
    const proposer = await createUser('guide');
    const other = await createUser('guide');
    await createPendingCity(proposer.user.id, { name: 'Cadaques' });

    const mine = await api().get('/api/cities?query=cadaq').set('Authorization', proposer.auth).expect(200);
    expect(mine.body.cities).toHaveLength(1);
    expect(mine.body.cities[0].status).toBe('pending');
    expect((await api().get('/api/cities?query=cadaq').set('Authorization', other.auth)).body.cities).toHaveLength(0);
    expect((await api().get('/api/cities?query=cadaq')).body.cities).toHaveLength(0);
  });
});

describe('POST /api/cities', () => {
  it('creates a pending city with a slug and the country time zone', async () => {
    const { auth } = await createUser('guide');
    const res = await api()
      .post('/api/cities')
      .set('Authorization', auth)
      .send({ countryCode: 'es', name: 'Tossa de Mar', latitude: 41.72, longitude: 2.93 })
      .expect(201);
    expect(res.body.city).toMatchObject({ slug: 'tossa-de-mar', status: 'pending', timezone: 'Europe/Madrid' });
  });

  it('returns CITY_EXISTS with the existing id for a duplicate', async () => {
    const { auth } = await createUser('guide');
    const res = await api()
      .post('/api/cities')
      .set('Authorization', auth)
      .send({ countryCode: 'ES', name: 'BARCELONA ', latitude: 41.4, longitude: 2.17 })
      .expect(409);
    expect(res.body.error).toMatchObject({ code: 'CITY_EXISTS', details: { cityId: await seededCityId('barcelona') } });
  });

  it('is for Guides only and validates input', async () => {
    const tourist = await createUser('tourist');
    await api().post('/api/cities').set('Authorization', tourist.auth).send({}).expect(403);
    const guide = await createUser('guide');
    const res = await api().post('/api/cities').set('Authorization', guide.auth).send({ countryCode: 'ES', name: 'X', latitude: 100, longitude: 0 }).expect(400);
    expect(res.body.error.details.latitude).toBeDefined();
    await api().post('/api/cities').set('Authorization', guide.auth).send({ countryCode: 'QQ', name: 'X', latitude: 1, longitude: 1 }).expect(400);
  });
});

describe('admin city decisions', () => {
  it('lists pending proposals and approves one with a time zone', async () => {
    const guide = await createUser('guide');
    const admin = await createUser('admin');
    const city = await createPendingCity(guide.user.id);
    await prisma.city.update({ where: { id: city.id }, data: { timezone: null } });

    const list = await api().get('/api/admin/cities?status=pending').set('Authorization', admin.auth).expect(200);
    expect(list.body.cities.map((c: { id: string }) => c.id)).toEqual([city.id]);

    const missing = await api().post(`/api/admin/cities/${city.id}/approve`).set('Authorization', admin.auth).send({}).expect(400);
    expect(missing.body.error.details.timezone).toBeDefined();
    await api().post(`/api/admin/cities/${city.id}/approve`).set('Authorization', admin.auth).send({ timezone: 'Mars/Olympus' }).expect(400);

    const res = await api().post(`/api/admin/cities/${city.id}/approve`).set('Authorization', admin.auth).send({ timezone: 'Europe/Madrid' }).expect(200);
    expect(res.body.city).toMatchObject({ status: 'approved', timezone: 'Europe/Madrid' });
    const row = await prisma.city.findUniqueOrThrow({ where: { id: city.id } });
    expect(row.reviewedById).toBe(admin.user.id);
    expect(row.reviewedAt).not.toBeNull();

    // Already decided.
    await api().post(`/api/admin/cities/${city.id}/reject`).set('Authorization', admin.auth).expect(409);
  });

  it('merges a pending city into an approved one and moves its Services', async () => {
    const guide = await createUser('guide');
    const admin = await createUser('admin');
    const city = await createPendingCity(guide.user.id);
    const { service } = await createService(guide.user.id, { cityId: city.id });
    const barcelona = await seededCityId('barcelona');

    const other = await createPendingCity(guide.user.id);
    await api().post(`/api/admin/cities/${city.id}/merge`).set('Authorization', admin.auth).send({ targetCityId: other.id }).expect(409);
    await api().post(`/api/admin/cities/${city.id}/merge`).set('Authorization', admin.auth).send({ targetCityId: city.id }).expect(409);

    const res = await api().post(`/api/admin/cities/${city.id}/merge`).set('Authorization', admin.auth).send({ targetCityId: barcelona }).expect(200);
    expect(res.body.city.status).toBe('merged');
    expect((await prisma.city.findUniqueOrThrow({ where: { id: city.id } })).mergedIntoId).toBe(barcelona);
    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).cityId).toBe(barcelona);

    // Proposing the merged name again points to the target.
    const dup = await api().post('/api/cities').set('Authorization', guide.auth).send({ countryCode: 'ES', name: city.name, latitude: 1, longitude: 1 }).expect(409);
    expect(dup.body.error.details.cityId).toBe(barcelona);
  });

  it('rejects a city and leaves its Services as drafts', async () => {
    const guide = await createUser('guide');
    const admin = await createUser('admin');
    const city = await createPendingCity(guide.user.id);
    const { service } = await createService(guide.user.id, { cityId: city.id });
    await api().post(`/api/admin/cities/${city.id}/reject`).set('Authorization', admin.auth).expect(200);
    expect((await prisma.city.findUniqueOrThrow({ where: { id: city.id } })).status).toBe('rejected');
    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).status).toBe('draft');
  });

  it('is admin only', async () => {
    const guide = await createUser('guide');
    await api().get('/api/admin/cities').set('Authorization', guide.auth).expect(403);
    await api().get('/api/admin/cities').expect(401);
    const admin = await createUser('admin');
    await api().post('/api/admin/cities/not-a-uuid/approve').set('Authorization', admin.auth).send({}).expect(404);
  });
});
