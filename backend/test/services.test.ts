import { beforeEach, describe, expect, it } from 'vitest';
import { createPendingCity, createService, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';
import { categoryIds, uploadPhotos, validServiceBody } from './supply.js';

const { api, app } = buildTestApp();

beforeEach(resetDb);

describe('POST /api/services', () => {
  it('creates a draft with categories and ordered photos', async () => {
    const { user, auth } = await createUser('guide');
    const photos = await uploadPhotos(app, auth, 2);
    const body = await validServiceBody(await seededCityId(), { photoFileIds: [photos[1], photos[0]] });
    const res = await api().post('/api/services').set('Authorization', auth).send(body).expect(201);

    expect(res.body.service).toMatchObject({
      status: 'draft',
      title: body.title,
      priceAmount: 4500,
      city: { slug: 'barcelona' },
      guide: { id: user.id },
      subscription: null,
    });
    expect(res.body.service.photos.map((p: { id: string }) => p.id)).toEqual([photos[1], photos[0]]);
    expect(res.body.service.coverPhoto.id).toBe(photos[1]);
    expect(res.body.service.categories.map((c: { slug: string }) => c.slug).sort()).toEqual(['food-drink', 'solo-friendly']);
    expect(await prisma.file.count({ where: { id: { in: photos }, status: 'ready' } })).toBe(2);
  });

  it('validates every field', async () => {
    const { auth } = await createUser('guide');
    const res = await api()
      .post('/api/services')
      .set('Authorization', auth)
      .send({ title: 'abc', description: 'short', priceAmount: 50, durationMinutes: 10, maxGuests: 0, latitude: 91, longitude: 0, meetingPoint: '', cityId: 'x', categoryIds: [] })
      .expect(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(
      ['categoryIds', 'cityId', 'description', 'durationMinutes', 'latitude', 'maxGuests', 'meetingPoint', 'priceAmount', 'title'].sort(),
    );
  });

  it('needs 1–5 known categories with at least one theme', async () => {
    const { auth } = await createUser('guide');
    const city = await seededCityId();
    const onlyAudience = await api().post('/api/services').set('Authorization', auth).send(await validServiceBody(city, { categoryIds: await categoryIds('solo-friendly') })).expect(400);
    expect(onlyAudience.body.error.details.categoryIds[0]).toMatch(/theme/);
    await api().post('/api/services').set('Authorization', auth).send(await validServiceBody(city, { categoryIds: ['00000000-0000-0000-0000-000000000000'] })).expect(400);
    const six = await categoryIds('food-drink', 'nightlife', 'nature', 'sports', 'photo-walk', 'hidden-gems');
    await api().post('/api/services').set('Authorization', auth).send(await validServiceBody(city, { categoryIds: six })).expect(400);
  });

  it('accepts the Guide\'s own pending city and refuses rejected or other Guides\' pending cities', async () => {
    const guide = await createUser('guide');
    const other = await createUser('guide');
    const mine = await createPendingCity(guide.user.id);
    const theirs = await createPendingCity(other.user.id);
    await api().post('/api/services').set('Authorization', guide.auth).send(await validServiceBody(mine.id)).expect(201);
    await api().post('/api/services').set('Authorization', guide.auth).send(await validServiceBody(theirs.id)).expect(400);
    await prisma.city.update({ where: { id: mine.id }, data: { status: 'rejected' } });
    await api().post('/api/services').set('Authorization', guide.auth).send(await validServiceBody(mine.id)).expect(409);
  });

  it('refuses someone else\'s photo and Tourists', async () => {
    const guide = await createUser('guide');
    const other = await createUser('guide');
    const [photo] = await uploadPhotos(app, other.auth);
    await api().post('/api/services').set('Authorization', guide.auth).send(await validServiceBody(await seededCityId(), { photoFileIds: [photo] })).expect(404);
    const tourist = await createUser('tourist');
    await api().post('/api/services').set('Authorization', tourist.auth).send(await validServiceBody(await seededCityId())).expect(403);
  });
});

describe('PATCH /api/services/:id', () => {
  it('edits fields, replaces categories and photos, deleting removed photos', async () => {
    const { user, auth } = await createUser('guide');
    const [a, b] = await uploadPhotos(app, auth, 2);
    const created = await api().post('/api/services').set('Authorization', auth).send(await validServiceBody(await seededCityId(), { photoFileIds: [a] })).expect(201);
    const id = created.body.service.id;

    const res = await api()
      .patch(`/api/services/${id}`)
      .set('Authorization', auth)
      .send({ priceAmount: 5000, categoryIds: await categoryIds('nightlife'), photoFileIds: [b] })
      .expect(200);
    expect(res.body.service.priceAmount).toBe(5000);
    expect(res.body.service.categories.map((c: { slug: string }) => c.slug)).toEqual(['nightlife']);
    expect(res.body.service.photos.map((p: { id: string }) => p.id)).toEqual([b]);
    expect(await prisma.file.findUnique({ where: { id: a } })).toBeNull();
    expect(user.id).toBe(res.body.service.guide.id);
  });

  it('locks the city once the Service leaves draft, and edits archived Services', async () => {
    const { user, auth } = await createUser('guide');
    const { service } = await createService(user.id, { status: 'archived' });
    const madrid = await seededCityId('madrid');
    const res = await api().patch(`/api/services/${service.id}`).set('Authorization', auth).send({ cityId: madrid }).expect(409);
    expect(res.body.error.code).toBe('INVALID_STATE');
    await api().patch(`/api/services/${service.id}`).set('Authorization', auth).send({ title: 'Better title here' }).expect(200);

    const { service: draft } = await createService(user.id);
    await api().patch(`/api/services/${draft.id}`).set('Authorization', auth).send({ cityId: madrid }).expect(200);
  });

  it('returns 404 for another Guide\'s Service', async () => {
    const owner = await createUser('guide');
    const other = await createUser('guide');
    const { service } = await createService(owner.user.id);
    await api().patch(`/api/services/${service.id}`).set('Authorization', other.auth).send({ title: 'Hijacked title' }).expect(404);
  });
});

describe('viewing Services', () => {
  it('lists the Guide\'s Services in every status', async () => {
    const { user, auth } = await createUser('guide');
    for (const status of ['draft', 'active', 'paused', 'archived'] as const) await createService(user.id, { status });
    await createService((await createUser('guide')).user.id);
    const res = await api().get('/api/services/mine').set('Authorization', auth).expect(200);
    expect(res.body.services.map((s: { status: string }) => s.status).sort()).toEqual(['active', 'archived', 'draft', 'paused']);
  });

  it('shows active Services to everyone and other statuses only to the owner and Admins', async () => {
    const owner = await createUser('guide');
    const tourist = await createUser('tourist');
    const admin = await createUser('admin');
    const { service: active } = await createService(owner.user.id, { status: 'active', withSubscription: true });
    const anon = await api().get(`/api/services/${active.id}`).expect(200);
    expect(anon.body.service).toMatchObject({ id: active.id, meetingPoint: expect.any(String), guide: { id: owner.user.id } });
    expect(anon.body.service.subscription).toBeUndefined();
    const mine = await api().get(`/api/services/${active.id}`).set('Authorization', owner.auth).expect(200);
    expect(mine.body.service.subscription).toMatchObject({ status: 'active' });

    for (const status of ['draft', 'paused', 'archived'] as const) {
      const { service } = await createService(owner.user.id, { status });
      await api().get(`/api/services/${service.id}`).expect(404);
      await api().get(`/api/services/${service.id}`).set('Authorization', tourist.auth).expect(404);
      await api().get(`/api/services/${service.id}`).set('Authorization', owner.auth).expect(200);
      await api().get(`/api/services/${service.id}`).set('Authorization', admin.auth).expect(200);
    }
  });
});
