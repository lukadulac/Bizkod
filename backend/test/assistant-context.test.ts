import { RequestContext } from '@mastra/core/request-context';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadUserContext } from '../src/modules/assistant/assistant.context.js';
import { STATE_KEY, createAssistantTools, type AssistantRequestState } from '../src/modules/assistant/assistant.tools.js';
import { createDiscoveryService } from '../src/modules/services/discovery.service.js';
import { createBooking, createProfile, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb, seededCityId } from './helpers.js';

const { api, ctx, clock } = buildTestApp();
const discovery = createDiscoveryService(ctx);

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

const categoryId = async (slug: string) => (await prisma.category.findUniqueOrThrow({ where: { slug } })).id;

describe('favorite categories on the own profile', () => {
  it('saves them in the given order, rejects unknown ones and clears with []', async () => {
    const { auth } = await createUser('tourist');
    const [food, nightlife] = [await categoryId('food-drink'), await categoryId('nightlife')];
    const res = await api().put('/api/profiles/me').set('Authorization', auth).send({ favoriteCategoryIds: [nightlife, food, nightlife] }).expect(200);
    expect(res.body.profile.favoriteCategories.map((c: { slug: string }) => c.slug)).toEqual(['nightlife', 'food-drink']);

    await api().put('/api/profiles/me').set('Authorization', auth).send({ favoriteCategoryIds: ['00000000-0000-4000-8000-000000000000'] }).expect(400);
    const cleared = await api().put('/api/profiles/me').set('Authorization', auth).send({ favoriteCategoryIds: [] }).expect(200);
    expect(cleared.body.profile.favoriteCategories).toEqual([]);
  });
});

describe('search across cities (assistant)', () => {
  it('searches every city, matches words in the host bio and city, and ranks favorite categories first', async () => {
    const guide = await createUser('guide', { firstName: 'Jelena' });
    await createProfile(guide.user.id, { bio: 'Architect and rakija lover.' });
    const { service: food } = await createService(guide.user.id, { status: 'active', title: 'Market morning', categorySlugs: ['food-drink'] });
    const { service: night } = await createService(guide.user.id, { status: 'active', title: 'Late bars', categorySlugs: ['nightlife'], cityId: await seededCityId('madrid') });
    await createService(guide.user.id, { status: 'draft', title: 'Draft one' });

    const all = await discovery.searchAnywhere({ limit: 10 });
    expect(all.services.map((s) => s.id).sort()).toEqual([food.id, night.id].sort());
    expect(all.services.find((s) => s.id === night.id)?.city.name).toBe('Madrid');

    const byBio = await discovery.searchAnywhere({ text: 'rakija madrid', limit: 10 });
    expect(byBio.services.map((s) => s.id)).toEqual([night.id]);

    const ranked = await discovery.searchAnywhere({ preferredCategoryIds: [await categoryId('nightlife')], limit: 10 });
    expect(ranked.services[0]!.id).toBe(night.id);
  });

  it('keeps only services with a free slot inside the date range, in the city time zone', async () => {
    const guide = await createUser('guide');
    const { service: inRange } = await createService(guide.user.id, { status: 'active' });
    const { service: outOfRange } = await createService(guide.user.id, { status: 'active' });
    // 23:30 UTC on 6 March is 00:30 on 7 March in Barcelona.
    await createSlot(inRange.id, { startsAt: new Date('2030-03-06T23:30:00.000Z') });
    await createSlot(outOfRange.id, { startsAt: new Date('2030-03-06T12:00:00.000Z') });

    const res = await discovery.searchAnywhere({ from: '2030-03-07', to: '2030-03-08', limit: 10 });
    expect(res.services.map((s) => s.id)).toEqual([inRange.id]);
    expect(res.services[0]!.nextSlotAt?.toISOString()).toBe('2030-03-06T23:30:00.000Z');
  });

  it('finds hosts by their bio and language', async () => {
    const photographer = await createUser('guide', { firstName: 'Nikola' });
    await createProfile(photographer.user.id, { bio: 'Photographer from Subotica.', languages: ['sr', 'hu'] });
    await createService(photographer.user.id, { status: 'active' });
    const cook = await createUser('guide', { firstName: 'Ivana' });
    await createProfile(cook.user.id, { bio: 'I cook like my grandmother.', languages: ['sr', 'it'] });
    await createService(cook.user.id, { status: 'active' });
    const noServices = await createUser('guide');
    await createProfile(noServices.user.id, { bio: 'Photographer too.' });

    expect((await discovery.searchHosts({ text: 'photographer', limit: 5 })).map((h) => h.firstName)).toEqual(['Nikola']);
    expect((await discovery.searchHosts({ language: 'it', limit: 5 })).map((h) => h.firstName)).toEqual(['Ivana']);
  });
});

describe('what the assistant knows about the user', () => {
  it('lists profile, favorites, saved and booked experiences and the nearest city, never contact details', async () => {
    const tourist = await createUser('tourist', { firstName: 'Ana' });
    await createProfile(tourist.user.id, { bio: 'Loves food markets.', languages: ['en', 'de'], phone: '+491701234567' });
    await prisma.favoriteCategory.create({ data: { userId: tourist.user.id, categoryId: await categoryId('food-drink') } });
    const guide = await createUser('guide');
    const { service: saved } = await createService(guide.user.id, { status: 'active', title: 'Saved tapas' });
    await prisma.favorite.create({ data: { userId: tourist.user.id, serviceId: saved.id } });
    const { service: booked } = await createService(guide.user.id, { status: 'active', title: 'Booked walk' });
    const slot = await createSlot(booked.id, { startsAt: new Date('2030-03-01T17:00:00.000Z') });
    await createBooking({ slotId: slot.id, touristId: tourist.user.id, status: 'completed' });

    const context = await loadUserContext(ctx, tourist.user.id, { latitude: 41.39, longitude: 2.17 });
    expect(context.nearestCity?.name).toBe('Barcelona');
    expect(context.favoriteCategoryIds).toEqual([await categoryId('food-drink')]);
    for (const fact of ['Ana', 'Loves food markets.', 'Food & drink', 'Saved tapas', 'Booked walk', 'completed', 'Barcelona']) {
      expect(context.summary).toContain(fact);
    }
    expect(context.summary).not.toContain('+491701234567');
    expect(context.summary).not.toContain(tourist.user.email);
  });

  it('saves favorite categories through the assistant tool, adding to the existing ones', async () => {
    const tourist = await createUser('tourist');
    const [food, nightlife] = [await categoryId('food-drink'), await categoryId('nightlife')];
    const state: AssistantRequestState = { userId: tourist.user.id, favoriteCategoryIds: [food], seen: new Map(), shown: [], profileUpdated: false };
    const requestContext = new RequestContext();
    requestContext.set(STATE_KEY, state);

    const { saveFavoriteCategories } = createAssistantTools(ctx);
    await saveFavoriteCategories.execute!({ categoryIds: [nightlife], mode: 'add' }, { requestContext } as never);
    expect(state.profileUpdated).toBe(true);
    const rows = await prisma.favoriteCategory.findMany({ where: { userId: tourist.user.id }, orderBy: { createdAt: 'asc' } });
    expect(rows.map((r) => r.categoryId)).toEqual([food, nightlife]);
  });
});
