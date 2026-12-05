import type { AppContext } from '../../app-context.js';
import { Prisma, type ServiceSubscription } from '../../generated/prisma/client.js';
import type { SubscriptionStatus } from '../../generated/prisma/enums.js';
import { violatedConstraint } from '../../lib/db-errors.js';
import { Errors } from '../../lib/errors.js';
import { addMonths } from '../../lib/timezone.js';
import { createPaymentsService, type ChargeOnceResult } from '../payments/payments.service.js';
import { missingContact } from '../profiles/profile-view.js';
import { createServicesService } from '../services/services.service.js';
import { MONTHLY_PLAN } from '../../scripts/seed-data.js';

/** A subscription that keeps (or is about to keep) its Service visible. At most one per Service. */
export const LIVE_SUBSCRIPTION: SubscriptionStatus[] = ['active', 'past_due'];

export function createSubscriptionsService(ctx: AppContext) {
  const { prisma, clock } = ctx;
  const payments = createPaymentsService(ctx);
  const services = createServicesService(ctx);

  async function ownSubscription(guideId: string, id: string) {
    const subscription = await prisma.serviceSubscription.findUnique({ where: { id }, include: { service: true } });
    if (!subscription || subscription.service.guideId !== guideId) throw Errors.notFound();
    return subscription;
  }

  /**
   * Charges the period after the current one: [current_period_end, + plan interval). Each attempt
   * has its own key, so a failed attempt stays failed and a retry is a new row. Two runs computing
   * the same attempt share the key, so the period is never charged twice.
   */
  async function chargeNextPeriod(subscription: ServiceSubscription, paymentMethodId: string, guideId: string): Promise<ChargeOnceResult & { periodEnd: Date }> {
    const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { id: subscription.planId } });
    const periodStart = subscription.currentPeriodEnd;
    const periodEnd = addMonths(periodStart, plan.intervalMonths);
    const attempt = (await prisma.payment.count({ where: { subscriptionId: subscription.id, periodStart } })) + 1;
    const result = await payments.chargeOnce({
      payerId: guideId,
      paymentMethodId,
      amount: subscription.priceAmount,
      currency: subscription.currency,
      purpose: 'subscription',
      subscriptionId: subscription.id,
      periodStart,
      periodEnd,
      idempotencyKey: `subscription:${subscription.id}:period:${periodStart.toISOString()}:attempt:${attempt}`,
    });
    return { ...result, periodEnd };
  }

  /** After a successful renewal or retry: the period moves on from where it was due (no free days). */
  async function advancePeriod(subscription: ServiceSubscription, periodEnd: Date, paymentMethodId: string) {
    const { count } = await prisma.serviceSubscription.updateMany({
      where: { id: subscription.id, status: subscription.status, currentPeriodEnd: subscription.currentPeriodEnd },
      data: {
        status: 'active',
        currentPeriodStart: subscription.currentPeriodEnd,
        currentPeriodEnd: periodEnd,
        nextChargeAt: subscription.cancelAtPeriodEnd ? null : periodEnd,
        paymentMethodId,
      },
    });
    return count;
  }

  /** Archives the Service when its subscription ends (expired, canceled at period end, admin). */
  async function archiveService(tx: Prisma.TransactionClient, serviceId: string) {
    await tx.service.updateMany({ where: { id: serviceId, status: { not: 'archived' } }, data: { status: 'archived', archivedAt: clock.now() } });
  }

  return {
    chargeNextPeriod,
    advancePeriod,
    archiveService,

    /**
     * Publishes a draft or archived Service by paying the first month (spec 0002, "Subscriptions").
     * The subscription row is written before the charge because a payment must point at it; if the
     * charge fails, that row ends as `expired` (kept as history) and the Service is unchanged.
     */
    async publish(guideId: string, serviceId: string, paymentMethodId: string) {
      const service = await prisma.service.findUnique({
        where: { id: serviceId },
        include: { city: true, guide: { include: { profile: true } }, _count: { select: { photos: true } } },
      });
      if (!service || service.guideId !== guideId) throw Errors.notFound();
      if (service.status !== 'draft' && service.status !== 'archived') throw Errors.invalidState('Only a draft or archived Service can be published.');
      if (service.guide.deactivatedAt) throw Errors.invalidState('This account is deactivated.');
      if (service.city.status !== 'approved') throw Errors.cityNotApproved();
      const missing = [...(service._count.photos === 0 ? ['photos'] : []), ...missingContact(service.guide.profile)];
      if (missing.length > 0) throw Errors.profileIncomplete(missing);
      if (await prisma.serviceSubscription.count({ where: { serviceId, status: { in: LIVE_SUBSCRIPTION } } })) {
        throw Errors.invalidState('This Service already has a live subscription.');
      }
      const card = await payments.assertUsableCard(guideId, paymentMethodId);
      const plan = await prisma.subscriptionPlan.findFirst({ where: { code: MONTHLY_PLAN.code, isActive: true } });
      if (!plan) throw Errors.invalidState('No subscription plan is available.');

      const now = clock.now();
      const periodEnd = addMonths(now, plan.intervalMonths);
      let subscription: ServiceSubscription;
      try {
        subscription = await prisma.serviceSubscription.create({
          data: {
            serviceId,
            planId: plan.id,
            paymentMethodId: card.id,
            status: 'active',
            priceAmount: plan.priceAmount,
            currency: plan.currency,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            nextChargeAt: periodEnd,
          },
        });
      } catch (err) {
        // Published twice at the same moment.
        if (violatedConstraint(err) === 'service_subscriptions_one_live_per_service') throw Errors.invalidState('This Service already has a live subscription.');
        throw err;
      }

      const charge = await payments.chargeOnce({
        payerId: guideId,
        paymentMethodId: card.id,
        amount: plan.priceAmount,
        currency: plan.currency,
        purpose: 'subscription',
        subscriptionId: subscription.id,
        periodStart: now,
        periodEnd,
        idempotencyKey: `subscription:${subscription.id}:initial`,
      });
      if (!charge.ok) {
        await prisma.serviceSubscription.update({ where: { id: subscription.id }, data: { status: 'expired', endedAt: now, nextChargeAt: null } });
        throw Errors.paymentFailed(charge.failureCode ?? 'unknown');
      }

      await prisma.service.update({
        where: { id: serviceId },
        data: { status: 'active', publishedAt: service.publishedAt ?? now, archivedAt: null, pausedAt: null },
      });
      return services.get(serviceId, { id: guideId, role: 'guide' });
    },

    /** Hidden at once; the subscription won't renew and ends at the end of the paid period. */
    async pause(guideId: string, serviceId: string) {
      await services.own(guideId, serviceId);
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.service.updateMany({ where: { id: serviceId, status: 'active' }, data: { status: 'paused', pausedAt: clock.now() } });
        if (count !== 1) throw Errors.invalidState('Only an active Service can be paused.');
        await tx.serviceSubscription.updateMany({
          where: { serviceId, status: { in: LIVE_SUBSCRIPTION } },
          data: { cancelAtPeriodEnd: true, nextChargeAt: null },
        });
      });
      return services.get(serviceId, { id: guideId, role: 'guide' });
    },

    /** Back to active within the paid period, with renewal on again. After the period: 409. */
    async resume(guideId: string, serviceId: string) {
      const service = await services.own(guideId, serviceId);
      if (service.status !== 'paused') throw Errors.invalidState('Only a paused Service can be resumed.');
      const subscription = await prisma.serviceSubscription.findFirst({ where: { serviceId, status: 'active' } });
      if (!subscription || subscription.currentPeriodEnd <= clock.now()) {
        throw Errors.invalidState('The paid period has ended; publish the Service again.');
      }
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.service.updateMany({ where: { id: serviceId, status: 'paused' }, data: { status: 'active', pausedAt: null } });
        if (count !== 1) throw Errors.invalidState('Only a paused Service can be resumed.');
        await tx.serviceSubscription.update({
          where: { id: subscription.id },
          data: { cancelAtPeriodEnd: false, nextChargeAt: subscription.currentPeriodEnd },
        });
      });
      return services.get(serviceId, { id: guideId, role: 'guide' });
    },

    /** Pays a past-due subscription now, optionally with another card (which becomes the renewal card). */
    async payNow(guideId: string, subscriptionId: string, paymentMethodId?: string) {
      const subscription = await ownSubscription(guideId, subscriptionId);
      if (subscription.status !== 'past_due') throw Errors.invalidState('Only a past-due subscription can be paid now.');
      const cardId = paymentMethodId ?? subscription.paymentMethodId;
      if (!cardId) throw Errors.validation({ paymentMethodId: ['Choose a card.'] });
      await payments.assertUsableCard(guideId, cardId);

      const charge = await chargeNextPeriod(subscription, cardId, guideId);
      if (!charge.ok) throw Errors.paymentFailed(charge.failureCode ?? 'unknown');
      await advancePeriod(subscription, charge.periodEnd, cardId);
      return services.get(subscription.serviceId, { id: guideId, role: 'guide' });
    },

    async changeCard(guideId: string, subscriptionId: string, paymentMethodId: string) {
      const subscription = await ownSubscription(guideId, subscriptionId);
      if (!LIVE_SUBSCRIPTION.includes(subscription.status)) throw Errors.invalidState('This subscription has ended.');
      await payments.assertUsableCard(guideId, paymentMethodId);
      await prisma.serviceSubscription.update({ where: { id: subscriptionId }, data: { paymentMethodId } });
      return services.get(subscription.serviceId, { id: guideId, role: 'guide' });
    },
  };
}

export type SubscriptionsService = ReturnType<typeof createSubscriptionsService>;
