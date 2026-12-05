import type { Job } from '../../app-context.js';
import { createReviewsService } from './reviews.service.js';

/** Publishes reviews whose 14-day window closed without the other side writing (not for no-shows). */
export const publishDueReviews: Job = (ctx) => createReviewsService(ctx).publishDue();
