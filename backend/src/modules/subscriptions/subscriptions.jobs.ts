import type { Job } from '../../app-context.js';
import { createSubscriptionsService } from './subscriptions.service.js';

/**
 * Renewals, past-due retries, expiry after the grace period and cancellation at period end
 * (spec 0002, "Subscriptions"). Conditional updates make a second run, or a run alongside a
 * Guide's action, change nothing twice.
 */
export const renewSubscriptions: Job = (ctx) => createSubscriptionsService(ctx).renewDue();
