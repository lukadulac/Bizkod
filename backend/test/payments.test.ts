import { beforeEach, describe, expect, it } from 'vitest';
import { createPaymentsService } from '../src/modules/payments/payments.service.js';
import { TEST_CARDS } from '../src/providers/payment.js';
import { createBooking, createCard, createService, createSlot, createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';

const { api, ctx, clock } = buildTestApp();
const payments = createPaymentsService(ctx);

beforeEach(resetDb);

const card = (number: string) => ({ number, expMonth: 12, expYear: 2035, cvc: '123' });

describe('saved cards', () => {
  it('stores only token, brand, last 4 and expiry; the first card is the default', async () => {
    const { user, auth } = await createUser('tourist');
    const res = await api().post('/api/payments/methods').set('Authorization', auth).send(card('4242 4242 4242 4242')).expect(201);
    expect(res.body.card).toMatchObject({ brand: 'visa', last4: '4242', isDefault: true });
    expect(JSON.stringify(res.body)).not.toContain('4242424242424242');
    expect(JSON.stringify(res.body)).not.toContain('pm_demo');

    const second = await api().post('/api/payments/methods').set('Authorization', auth).send(card(TEST_CARDS.insufficient_funds)).expect(201);
    expect(second.body.card.isDefault).toBe(false);
    const row = await prisma.paymentMethod.findUniqueOrThrow({ where: { id: second.body.card.id } });
    expect(row.providerPaymentMethodId).toMatch(/^pm_demo_insufficient_funds_/);
    expect(row.userId).toBe(user.id);
  });

  it('accepts every test card and rejects invalid ones', async () => {
    const { auth } = await createUser('tourist');
    for (const number of Object.values(TEST_CARDS)) {
      await api().post('/api/payments/methods').set('Authorization', auth).send(card(number)).expect(201);
    }
    const bad = await api().post('/api/payments/methods').set('Authorization', auth).send(card('4242424242424241')).expect(400);
    expect(bad.body.error.details.number).toBeDefined();
    await api().post('/api/payments/methods').set('Authorization', auth).send({ ...card(TEST_CARDS.success), expYear: 2020 }).expect(400);
  });

  it('switches the default and lists only attached cards', async () => {
    const { user, auth } = await createUser('tourist');
    const first = await createCard(user.id);
    const second = await createCard(user.id, 'declined');
    const res = await api().put(`/api/payments/methods/${second.id}/default`).set('Authorization', auth).expect(200);
    expect(res.body.cards.find((c: { isDefault: boolean }) => c.isDefault).id).toBe(second.id);
    expect((await prisma.paymentMethod.findUniqueOrThrow({ where: { id: first.id } })).isDefault).toBe(false);

    await api().delete(`/api/payments/methods/${second.id}`).set('Authorization', auth).expect(204);
    const list = await api().get('/api/payments/methods').set('Authorization', auth).expect(200);
    expect(list.body.cards).toEqual([expect.objectContaining({ id: first.id, isDefault: true })]);
  });

  it('refuses removing a card used by a live subscription or an unpaid booking, and hides other users\' cards', async () => {
    const guide = await createUser('guide');
    const { subscription } = await createService(guide.user.id, { status: 'active', withSubscription: true });
    await api().delete(`/api/payments/methods/${subscription!.paymentMethodId}`).set('Authorization', guide.auth).expect(409);

    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id);
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id });
    await api().delete(`/api/payments/methods/${booking.paymentMethodId}`).set('Authorization', tourist.auth).expect(409);

    await api().delete(`/api/payments/methods/${booking.paymentMethodId}`).set('Authorization', guide.auth).expect(404);
  });
});

describe('charge and refund core', () => {
  async function pendingBooking() {
    const guide = await createUser('guide');
    const tourist = await createUser('tourist');
    const { service } = await createService(guide.user.id, { status: 'active' });
    const slot = await createSlot(service.id);
    const failing = await createCard(tourist.user.id, 'insufficient_funds', { isDefault: true });
    const good = await createCard(tourist.user.id, 'success', { isDefault: false });
    const { booking } = await createBooking({ slotId: slot.id, touristId: tourist.user.id, paymentMethodId: failing.id });
    return { booking, tourist, failing, good };
  }

  const chargeInput = (b: { id: string; touristId: string; totalAmount: number }, paymentMethodId: string, attempt: number) => ({
    payerId: b.touristId,
    paymentMethodId,
    amount: b.totalAmount,
    currency: 'EUR',
    purpose: 'booking' as const,
    bookingId: b.id,
    idempotencyKey: `booking:${b.id}:attempt:${attempt}`,
  });

  it('keeps a failed attempt and records a later successful one as a second row', async () => {
    const { booking, failing, good } = await pendingBooking();
    const failed = await payments.chargeOnce(chargeInput(booking, failing.id, 1));
    expect(failed).toMatchObject({ ok: false, failureCode: 'insufficient_funds', payment: { status: 'failed' } });

    const ok = await payments.chargeOnce(chargeInput(booking, good.id, 2));
    expect(ok).toMatchObject({ ok: true, payment: { status: 'succeeded' } });

    const rows = await prisma.payment.findMany({ where: { bookingId: booking.id }, orderBy: { createdAt: 'asc' } });
    expect(rows.map((p) => p.status)).toEqual(['failed', 'succeeded']);
    const events = await prisma.paymentEvent.findMany({ where: { paymentId: { in: rows.map((r) => r.id) } } });
    expect(events.map((e) => e.type).sort()).toEqual(['charge.failed', 'charge.succeeded']);
  });

  it('never charges twice for one idempotency key, and a failed row stays failed', async () => {
    const { booking, failing, good } = await pendingBooking();
    const first = await payments.chargeOnce(chargeInput(booking, good.id, 1));
    const again = await payments.chargeOnce(chargeInput(booking, good.id, 1));
    expect(again.payment.id).toBe(first.payment.id);
    expect(await prisma.payment.count({ where: { bookingId: booking.id } })).toBe(1);

    const failed = await payments.chargeOnce(chargeInput(booking, failing.id, 2));
    const retried = await payments.chargeOnce({ ...chargeInput(booking, good.id, 2) });
    expect(retried.ok).toBe(false);
    expect(retried.payment.id).toBe(failed.payment.id);
  });

  it('refunds once, marks the payment refunded and logs the event', async () => {
    const { booking, good } = await pendingBooking();
    const { payment } = await payments.chargeOnce(chargeInput(booking, good.id, 1));
    const refund = await payments.refundPayment({ paymentId: payment.id, initiatedBy: 'guide', reason: 'Rain' });
    const again = await payments.refundPayment({ paymentId: payment.id, initiatedBy: 'guide' });
    expect(again.id).toBe(refund.id);
    expect(refund).toMatchObject({ status: 'succeeded', amount: payment.amount, idempotencyKey: `refund:${payment.id}` });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe('refunded');
    expect(await prisma.refund.count()).toBe(1);
    expect(await prisma.paymentEvent.count({ where: { type: 'refund.succeeded' } })).toBe(1);
  });

  it('assertUsableCard: 404 for another user, 409 for removed or expired cards', async () => {
    const a = await createUser('tourist');
    const b = await createUser('tourist');
    const cardA = await createCard(a.user.id);
    await expect(payments.assertUsableCard(b.user.id, cardA.id)).rejects.toMatchObject({ status: 404 });
    await expect(payments.assertUsableCard(a.user.id, cardA.id)).resolves.toMatchObject({ id: cardA.id });

    await prisma.paymentMethod.update({ where: { id: cardA.id }, data: { expYear: clock.now().getUTCFullYear(), expMonth: 1 } });
    await expect(payments.assertUsableCard(a.user.id, cardA.id)).rejects.toMatchObject({ status: 409 });
    await prisma.paymentMethod.update({ where: { id: cardA.id }, data: { expYear: 2040, detachedAt: clock.now() } });
    await expect(payments.assertUsableCard(a.user.id, cardA.id)).rejects.toMatchObject({ status: 409 });
  });
});
