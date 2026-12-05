import { beforeEach, describe, expect, it } from 'vitest';
import { createCard, createPendingCity, createProfile, createService, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';
import { uploadPhotos } from './supply.js';

const { api, app, clock } = buildTestApp();

beforeEach(async () => {
  await resetDb();
  clock.set(new Date('2030-03-04T09:00:00.000Z'));
});

/** A Guide with a complete contact, a card and a draft Service with one photo. */
async function readyDraft({ card = 'success' as 'success' | 'insufficient_funds', cityId }: { card?: 'success' | 'insufficient_funds'; cityId?: string } = {}) {
  const guide = await createUser('guide');
  await createProfile(guide.user.id, { contactComplete: true });
  const paymentMethod = await createCard(guide.user.id, card);
  const { service } = await createService(guide.user.id, { cityId });
  const [photo] = await uploadPhotos(app, guide.auth);
  await api().patch(`/api/services/${service.id}`).set('Authorization', guide.auth).send({ photoFileIds: [photo] }).expect(200);
  return { guide, service, paymentMethod };
}

const publish = (auth: string, serviceId: string, paymentMethodId: string) =>
  api().post(`/api/services/${serviceId}/publish`).set('Authorization', auth).send({ paymentMethodId });

describe('POST /api/services/:id/publish', () => {
  it('charges the first month and makes the Service active and visible', async () => {
    const { guide, service, paymentMethod } = await readyDraft();
    const res = await publish(guide.auth, service.id, paymentMethod.id).expect(200);
    expect(res.body.service).toMatchObject({
      status: 'active',
      publishedAt: '2030-03-04T09:00:00.000Z',
      subscription: { status: 'active', priceAmount: 999, currentPeriodEnd: '2030-04-04T09:00:00.000Z', nextChargeAt: '2030-04-04T09:00:00.000Z' },
    });
    const payment = await prisma.payment.findFirstOrThrow({ where: { subscriptionId: res.body.service.subscription.id } });
    expect(payment).toMatchObject({ status: 'succeeded', amount: 999, purpose: 'subscription' });
    await api().get(`/api/services/${service.id}`).expect(200);
  });

  it('returns 402 with the decline code and leaves the Service a draft', async () => {
    const { guide, service, paymentMethod } = await readyDraft({ card: 'insufficient_funds' });
    const res = await publish(guide.auth, service.id, paymentMethod.id).expect(402);
    expect(res.body.error).toMatchObject({ code: 'PAYMENT_FAILED', details: { failureCode: 'insufficient_funds' } });
    expect((await prisma.service.findUniqueOrThrow({ where: { id: service.id } })).status).toBe('draft');
    expect(await prisma.payment.findFirst({ where: { payerId: guide.user.id } })).toMatchObject({ status: 'failed' });
    await api().get(`/api/services/${service.id}`).expect(404);

    // Retry with a good card works: the failed attempt doesn't block it.
    const good = await createCard(guide.user.id, 'success');
    await publish(guide.auth, service.id, good.id).expect(200);
  });

  it('refuses with a reason: city not approved, missing photo or contact, wrong status', async () => {
    const guide = await createUser('guide');
    const card = await createCard(guide.user.id);
    const pending = await createPendingCity(guide.user.id);
    const { service: inPending } = await createService(guide.user.id, { cityId: pending.id });
    expect((await publish(guide.auth, inPending.id, card.id).expect(409)).body.error.code).toBe('CITY_NOT_APPROVED');

    const { service } = await createService(guide.user.id);
    const res = await publish(guide.auth, service.id, card.id).expect(409);
    expect(res.body.error).toMatchObject({ code: 'PROFILE_INCOMPLETE', details: { missing: ['photos', 'phone', 'whatsappOrViber'] } });

    const { service: active } = await createService(guide.user.id, { status: 'active', withSubscription: true });
    expect((await publish(guide.auth, active.id, card.id).expect(409)).body.error.code).toBe('INVALID_STATE');

    const other = await createUser('guide');
    await publish(other.auth, service.id, card.id).expect(404);
  });

  it('reactivating an archived Service creates a new subscription row and keeps the old one', async () => {
    const { guide, service, paymentMethod } = await readyDraft();
    await publish(guide.auth, service.id, paymentMethod.id).expect(200);
    await prisma.serviceSubscription.updateMany({ where: { serviceId: service.id }, data: { status: 'expired', endedAt: clock.now() } });
    await prisma.service.update({ where: { id: service.id }, data: { status: 'archived', archivedAt: clock.now() } });

    clock.advance({ days: 40 });
    const res = await publish(guide.auth, service.id, paymentMethod.id).expect(200);
    expect(res.body.service.status).toBe('active');
    expect(res.body.service.publishedAt).toBe('2030-03-04T09:00:00.000Z'); // first publish kept
    const rows = await prisma.serviceSubscription.findMany({ where: { serviceId: service.id }, orderBy: { createdAt: 'asc' } });
    expect(rows.map((r) => r.status)).toEqual(['expired', 'active']);
  });
});

describe('pause and resume', () => {
  it('pause hides the Service and stops renewal; resume within the period turns both back on', async () => {
    const { guide, service, paymentMethod } = await readyDraft();
    await publish(guide.auth, service.id, paymentMethod.id).expect(200);

    const paused = await api().post(`/api/services/${service.id}/pause`).set('Authorization', guide.auth).expect(200);
    expect(paused.body.service).toMatchObject({ status: 'paused', subscription: { cancelAtPeriodEnd: true, nextChargeAt: null } });
    await api().get(`/api/services/${service.id}`).expect(404);
    await api().post(`/api/services/${service.id}/pause`).set('Authorization', guide.auth).expect(409);

    clock.advance({ days: 10 });
    const resumed = await api().post(`/api/services/${service.id}/resume`).set('Authorization', guide.auth).expect(200);
    expect(resumed.body.service).toMatchObject({ status: 'active', subscription: { cancelAtPeriodEnd: false, nextChargeAt: '2030-04-04T09:00:00.000Z' } });
  });

  it('resume after the paid period returns 409', async () => {
    const { guide, service, paymentMethod } = await readyDraft();
    await publish(guide.auth, service.id, paymentMethod.id).expect(200);
    await api().post(`/api/services/${service.id}/pause`).set('Authorization', guide.auth).expect(200);
    clock.advance({ days: 32 });
    await api().post(`/api/services/${service.id}/resume`).set('Authorization', guide.auth).expect(409);
  });
});

describe('paying and changing the card', () => {
  it('pays a past-due subscription with another card, continuing the period without free days', async () => {
    const guide = await createUser('guide');
    const failing = await createCard(guide.user.id, 'insufficient_funds');
    const { service, subscription } = await createService(guide.user.id, { status: 'active', withSubscription: true, now: clock.now() });
    const periodEnd = subscription!.currentPeriodEnd;
    await prisma.serviceSubscription.update({ where: { id: subscription!.id }, data: { status: 'past_due', paymentMethodId: failing.id } });
    clock.set(new Date(periodEnd.getTime() + 2 * 86_400_000));

    const declined = await api().post(`/api/subscriptions/${subscription!.id}/pay`).set('Authorization', guide.auth).send({}).expect(402);
    expect(declined.body.error.details.failureCode).toBe('insufficient_funds');

    const good = await createCard(guide.user.id, 'success');
    const res = await api().post(`/api/subscriptions/${subscription!.id}/pay`).set('Authorization', guide.auth).send({ paymentMethodId: good.id }).expect(200);
    expect(res.body.service.subscription).toMatchObject({ status: 'active', currentPeriodStart: periodEnd.toISOString(), paymentMethodId: good.id });
    expect(await prisma.payment.count({ where: { subscriptionId: subscription!.id, periodStart: periodEnd } })).toBe(2);
    await api().post(`/api/subscriptions/${subscription!.id}/pay`).set('Authorization', guide.auth).send({}).expect(409);
    expect(service.id).toBeDefined();
  });

  it('changes the renewal card; other Guides get 404', async () => {
    const guide = await createUser('guide');
    const { subscription } = await createService(guide.user.id, { status: 'active', withSubscription: true });
    const card = await createCard(guide.user.id, 'success');
    const res = await api().put(`/api/subscriptions/${subscription!.id}/payment-method`).set('Authorization', guide.auth).send({ paymentMethodId: card.id }).expect(200);
    expect(res.body.service.subscription.paymentMethodId).toBe(card.id);
    const other = await createUser('guide');
    await api().put(`/api/subscriptions/${subscription!.id}/payment-method`).set('Authorization', other.auth).send({ paymentMethodId: card.id }).expect(404);
  });
});
