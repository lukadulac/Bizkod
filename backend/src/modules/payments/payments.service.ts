import type { AppContext } from '../../app-context.js';
import { Prisma, type Payment, type PaymentMethod, type Refund } from '../../generated/prisma/client.js';
import type { Actor, PaymentPurpose } from '../../generated/prisma/enums.js';
import { Errors } from '../../lib/errors.js';
import type { ProviderEvent } from '../../providers/payment.js';
import type { AddCardInput } from './payments.schemas.js';

/** What the API returns for a saved card. Never the provider token. */
export function cardView(card: PaymentMethod) {
  return {
    id: card.id,
    brand: card.brand,
    last4: card.last4,
    expMonth: card.expMonth,
    expYear: card.expYear,
    isDefault: card.isDefault,
    createdAt: card.createdAt,
  };
}

export interface ChargeOnceInput {
  payerId: string;
  paymentMethodId: string;
  amount: number;
  currency: string;
  purpose: PaymentPurpose;
  bookingId?: string;
  subscriptionId?: string;
  periodStart?: Date;
  periodEnd?: Date;
  /** One key per attempt, e.g. "booking:<id>:attempt:2". The same key never charges twice. */
  idempotencyKey: string;
}

export interface ChargeOnceResult {
  payment: Payment;
  ok: boolean;
  failureCode?: string;
}

/** Card statuses that keep a card in use (spec 0002, "Payments": removing it is refused). */
const LIVE_SUBSCRIPTION = ['active', 'past_due'] as const;
const UNPAID_BOOKING = ['pending', 'payment_failed'] as const;

export function isCardExpired(card: Pick<PaymentMethod, 'expMonth' | 'expYear'>, now: Date): boolean {
  // Valid until the end of the expiry month.
  return Date.UTC(card.expYear, card.expMonth, 1) <= now.getTime();
}

/**
 * Saved cards and the charge and refund core (spec 0003, "Contracts between the tracks").
 * Subscriptions and bookings call chargeOnce / refundPayment / assertUsableCard.
 */
export function createPaymentsService({ prisma, paymentProvider, clock }: AppContext) {
  async function logEvents(events: ProviderEvent[], paymentId: string) {
    if (events.length === 0) return;
    // Unique by provider_event_id: an event delivered twice is stored once.
    await prisma.paymentEvent.createMany({
      data: events.map((e) => ({
        provider: paymentProvider.name,
        providerEventId: e.id,
        type: e.type,
        paymentId,
        payload: e.payload as Prisma.InputJsonValue,
        processedAt: clock.now(),
      })),
      skipDuplicates: true,
    });
  }

  async function ownCard(userId: string, id: string) {
    const card = await prisma.paymentMethod.findUnique({ where: { id } });
    if (!card || card.userId !== userId || card.detachedAt) throw Errors.notFound();
    return card;
  }

  return {
    async addCard(userId: string, input: AddCardInput) {
      const result = await paymentProvider.createPaymentMethod(input);
      if (!result.ok) {
        const field = { invalid_number: 'number', invalid_expiry: 'expMonth', invalid_cvc: 'cvc' }[result.failureCode];
        throw Errors.validation({ [field]: [result.failureMessage] });
      }
      const { card } = result;
      return prisma.$transaction(async (tx) => {
        const hasDefault = await tx.paymentMethod.count({ where: { userId, isDefault: true, detachedAt: null } });
        const created = await tx.paymentMethod.create({
          data: {
            userId,
            provider: paymentProvider.name,
            providerPaymentMethodId: card.token,
            brand: card.brand,
            last4: card.last4,
            expMonth: card.expMonth,
            expYear: card.expYear,
            isDefault: hasDefault === 0,
          },
        });
        return cardView(created);
      });
    },

    async listCards(userId: string) {
      const cards = await prisma.paymentMethod.findMany({
        where: { userId, detachedAt: null },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      });
      return cards.map(cardView);
    },

    async setDefault(userId: string, id: string) {
      await ownCard(userId, id);
      await prisma.$transaction([
        prisma.paymentMethod.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } }),
        prisma.paymentMethod.update({ where: { id }, data: { isDefault: true } }),
      ]);
      return this.listCards(userId);
    },

    /** Sets detached_at; refused while a live subscription or an unpaid Booking uses the card. */
    async removeCard(userId: string, id: string) {
      const card = await ownCard(userId, id);
      const [subscriptions, bookings] = await Promise.all([
        prisma.serviceSubscription.count({ where: { paymentMethodId: id, status: { in: [...LIVE_SUBSCRIPTION] } } }),
        prisma.booking.count({ where: { paymentMethodId: id, status: { in: [...UNPAID_BOOKING] } } }),
      ]);
      if (subscriptions > 0) throw Errors.invalidState('This card pays for a live subscription. Change the subscription card first.');
      if (bookings > 0) throw Errors.invalidState('This card is used by a booking that is not paid yet.');

      await prisma.$transaction(async (tx) => {
        await tx.paymentMethod.update({ where: { id }, data: { detachedAt: clock.now(), isDefault: false } });
        if (card.isDefault) {
          // The newest remaining card becomes the default.
          const next = await tx.paymentMethod.findFirst({ where: { userId, detachedAt: null }, orderBy: { createdAt: 'desc' } });
          if (next) await tx.paymentMethod.update({ where: { id: next.id }, data: { isDefault: true } });
        }
      });
    },

    /** 404 for someone else's (or an unknown) card, 409 for a removed or expired one. */
    async assertUsableCard(userId: string, paymentMethodId: string): Promise<PaymentMethod> {
      const card = await prisma.paymentMethod.findUnique({ where: { id: paymentMethodId } });
      if (!card || card.userId !== userId) throw Errors.notFound();
      if (card.detachedAt) throw Errors.invalidState('This card was removed.');
      if (isCardExpired(card, clock.now())) throw Errors.invalidState('This card has expired.');
      return card;
    },

    /**
     * One charge attempt. Writes a `pending` payment, calls the provider outside any transaction,
     * then marks the row `succeeded` or `failed`. A crash in between leaves a visible pending row,
     * never a silent charge. A repeated key returns the stored result; a pending row is finished by
     * calling the provider again with the same key, which the provider answers without charging twice.
     */
    async chargeOnce(input: ChargeOnceInput): Promise<ChargeOnceResult> {
      const card = await prisma.paymentMethod.findUnique({ where: { id: input.paymentMethodId } });
      if (!card || card.userId !== input.payerId) throw Errors.notFound();

      let payment = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (payment && payment.status !== 'pending') return result(payment);

      payment ??= await prisma.payment
        .create({
          data: {
            payerId: input.payerId,
            purpose: input.purpose,
            bookingId: input.bookingId ?? null,
            subscriptionId: input.subscriptionId ?? null,
            paymentMethodId: card.id,
            amount: input.amount,
            currency: input.currency,
            status: 'pending',
            provider: paymentProvider.name,
            idempotencyKey: input.idempotencyKey,
            periodStart: input.periodStart ?? null,
            periodEnd: input.periodEnd ?? null,
          },
        })
        .catch(async (err: unknown) => {
          // The same attempt started in parallel: continue with its row.
          if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            return prisma.payment.findUniqueOrThrow({ where: { idempotencyKey: input.idempotencyKey } });
          }
          throw err;
        });

      const charge = await paymentProvider.charge({
        token: card.providerPaymentMethodId,
        amount: input.amount,
        currency: input.currency,
        idempotencyKey: input.idempotencyKey,
      });
      const now = clock.now();
      // Conditional: only a pending row is finished, so a failed row never becomes a successful one.
      await prisma.payment.updateMany({
        where: { id: payment.id, status: 'pending' },
        data: charge.ok
          ? { status: 'succeeded', providerPaymentId: charge.providerPaymentId, succeededAt: now }
          : {
              status: 'failed',
              providerPaymentId: charge.providerPaymentId,
              failureCode: charge.failureCode,
              failureMessage: charge.failureMessage,
              failedAt: now,
            },
      });
      await logEvents(charge.events, payment.id);
      return result(await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } }));
    },

    /** Full refund of a successful payment, key `refund:<paymentId>`. Calling it twice refunds once. */
    async refundPayment(input: { paymentId: string; initiatedBy: Actor; reason?: string }): Promise<Refund> {
      const payment = await prisma.payment.findUnique({ where: { id: input.paymentId } });
      if (!payment) throw Errors.notFound();
      const idempotencyKey = `refund:${payment.id}`;

      const existing = await prisma.refund.findUnique({ where: { idempotencyKey } });
      if (existing?.status === 'succeeded') return existing;
      if (payment.status !== 'succeeded' && !existing) throw Errors.invalidState('Only a successful payment can be refunded.');
      if (!payment.providerPaymentId) throw Errors.invalidState('The payment has no provider id.');

      const refund =
        existing ??
        (await prisma.refund.create({
          data: {
            paymentId: payment.id,
            amount: payment.amount,
            currency: payment.currency,
            status: 'pending',
            reason: input.reason ?? null,
            initiatedBy: input.initiatedBy,
            idempotencyKey,
          },
        }));

      const outcome = await paymentProvider.refund({ providerPaymentId: payment.providerPaymentId, amount: payment.amount, idempotencyKey });
      await logEvents(outcome.events, payment.id);
      if (!outcome.ok) {
        return prisma.refund.update({ where: { id: refund.id }, data: { status: 'failed', providerRefundId: outcome.providerRefundId } });
      }
      const [updated] = await prisma.$transaction([
        prisma.refund.update({
          where: { id: refund.id },
          data: { status: 'succeeded', providerRefundId: outcome.providerRefundId, succeededAt: clock.now() },
        }),
        prisma.payment.update({ where: { id: payment.id }, data: { status: 'refunded' } }),
      ]);
      return updated;
    },
  };
}

function result(payment: Payment): ChargeOnceResult {
  return payment.status === 'failed'
    ? { payment, ok: false, failureCode: payment.failureCode ?? 'unknown' }
    : { payment, ok: payment.status === 'succeeded' || payment.status === 'refunded' };
}

export type PaymentsService = ReturnType<typeof createPaymentsService>;
