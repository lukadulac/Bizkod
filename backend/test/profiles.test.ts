import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryStorage } from '../src/providers/storage.js';
import { createProfile, createService, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';
import { png } from './images.js';

const storage = new InMemoryStorage();
const { api } = buildTestApp({ storage });

beforeEach(async () => {
  await resetDb();
  storage.objects.clear();
});

const uploadAvatar = async (auth: string) =>
  (await api().post('/api/files').set('Authorization', auth).field('purpose', 'avatar').attach('file', await png(), 'a.png').expect(201)).body.file;

describe('own profile', () => {
  it('returns an empty profile before the first edit, then creates and updates it', async () => {
    const { auth } = await createUser('guide');
    const empty = await api().get('/api/profiles/me').set('Authorization', auth).expect(200);
    expect(empty.body.profile).toMatchObject({ bio: null, languages: [], contactComplete: false, missingContact: ['phone', 'whatsappOrViber'] });

    const spain = await prisma.country.findUniqueOrThrow({ where: { code: 'ES' } });
    const res = await api()
      .put('/api/profiles/me')
      .set('Authorization', auth)
      .send({ bio: 'Born in Gràcia.', languages: ['EN', 'es', 'en'], homeCountryId: spain.id, phone: '+34600111222', hasWhatsapp: true, contactHours: '9-21' })
      .expect(200);
    expect(res.body.profile).toMatchObject({
      bio: 'Born in Gràcia.',
      languages: ['en', 'es'],
      homeCountry: { code: 'ES' },
      phone: '+34600111222',
      contactComplete: true,
      missingContact: [],
    });

    const partial = await api().put('/api/profiles/me').set('Authorization', auth).send({ bio: null }).expect(200);
    expect(partial.body.profile).toMatchObject({ bio: null, phone: '+34600111222' });
  });

  it('validates phone, languages and country', async () => {
    const { auth } = await createUser('tourist');
    const res = await api().put('/api/profiles/me').set('Authorization', auth).send({ phone: '0600111222', languages: ['eng'] }).expect(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['languages', 'phone']);
    await api().put('/api/profiles/me').set('Authorization', auth).send({ homeCountryId: '00000000-0000-0000-0000-000000000000' }).expect(400);
  });

  it("lets a tourist change their phone number but not remove it; a guide may remove theirs", async () => {
    const tourist = await createUser('tourist');
    await api().put('/api/profiles/me').set('Authorization', tourist.auth).send({ phone: '+381601234567' }).expect(200);
    const removed = await api().put('/api/profiles/me').set('Authorization', tourist.auth).send({ phone: null }).expect(400);
    expect(removed.body.error.details.phone).toBeDefined();
    const changed = await api().put('/api/profiles/me').set('Authorization', tourist.auth).send({ phone: '+381609876543' }).expect(200);
    expect(changed.body.profile.phone).toBe('+381609876543');

    const guide = await createUser('guide');
    await api().put('/api/profiles/me').set('Authorization', guide.auth).send({ phone: '+34600111222' }).expect(200);
    const cleared = await api().put('/api/profiles/me').set('Authorization', guide.auth).send({ phone: null }).expect(200);
    expect(cleared.body.profile.phone).toBeNull();
  });

  it('attaches an avatar and deletes the old one when it is replaced', async () => {
    const { auth } = await createUser('tourist');
    const first = await uploadAvatar(auth);
    const set = await api().put('/api/profiles/me').set('Authorization', auth).send({ avatarFileId: first.id }).expect(200);
    expect(set.body.profile.avatar).toMatchObject({ id: first.id, url: `/api/files/${first.id}` });
    expect((await prisma.file.findUniqueOrThrow({ where: { id: first.id } })).status).toBe('ready');
    const firstKey = (await prisma.file.findUniqueOrThrow({ where: { id: first.id } })).storageKey;

    const second = await uploadAvatar(auth);
    await api().put('/api/profiles/me').set('Authorization', auth).send({ avatarFileId: second.id }).expect(200);
    expect(await prisma.file.findUnique({ where: { id: first.id } })).toBeNull();
    expect(storage.objects.has(firstKey)).toBe(false);
    await api().get(`/api/files/${first.id}`).expect(404);
    await api().get(`/api/files/${second.id}`).expect(200);
  });

  it('refuses someone else\'s file as avatar', async () => {
    const a = await createUser('tourist');
    const b = await createUser('tourist');
    const file = await uploadAvatar(a.auth);
    await api().put('/api/profiles/me').set('Authorization', b.auth).send({ avatarFileId: file.id }).expect(404);
  });
});

describe('GET /api/users/:id/profile', () => {
  it('shows the public profile and active Services, never contact details', async () => {
    const { user } = await createUser('guide', { firstName: 'Marta' });
    await createProfile(user.id, { contactComplete: true, ratingSum: 9, ratingCount: 2 });
    const { service } = await createService(user.id, { status: 'active' });
    await createService(user.id, { status: 'draft' });

    const res = await api().get(`/api/users/${user.id}/profile`).expect(200);
    expect(res.body.profile).toMatchObject({ firstName: 'Marta', role: 'guide', rating: { average: 4.5, count: 2 } });
    expect(res.body.profile.services.map((s: { id: string }) => s.id)).toEqual([service.id]);
    const body = JSON.stringify(res.body);
    for (const secret of ['phone', 'hasWhatsapp', 'hasViber', 'contactHours', '+34600123456']) expect(body).not.toContain(secret);
  });

  it('returns 404 for deactivated users, admins and unknown ids', async () => {
    const gone = await createUser('guide', { deactivatedAt: new Date() });
    const admin = await createUser('admin');
    await api().get(`/api/users/${gone.user.id}/profile`).expect(404);
    await api().get(`/api/users/${admin.user.id}/profile`).expect(404);
    await api().get('/api/users/nope/profile').expect(404);
  });
});
