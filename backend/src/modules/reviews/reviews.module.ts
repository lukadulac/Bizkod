import { Router } from 'express';
import { z } from 'zod';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam, pageParams, parseQuery } from '../../lib/http.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createReviewsService } from './reviews.service.js';

// Scope: two-way blind reviews, rating aggregates, review photos, publishing job.
// Rules: spec 0002 "Reviews". Tickets 16, 17.
const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
  photoFileIds: z
    .array(z.uuid())
    .max(5)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate ids.')
    .optional(),
});
const pageQuery = z.object(pageParams);

export const reviewsModule: FeatureModule = {
  name: 'reviews',
  router: (ctx: AppContext) => {
    const router = Router();
    const reviews = createReviewsService(ctx);

    router.post('/bookings/:id/reviews', requireAuth(ctx.config), validate(createReviewSchema), async (req, res) => {
      res.status(201).json({ review: await reviews.create(idParam(req), caller(req), req.body as z.infer<typeof createReviewSchema>) });
    });
    router.get('/users/:id/reviews', optionalAuth(ctx.config), async (req, res) => {
      res.json(await reviews.listAboutUser(idParam(req), req.user, parseQuery(pageQuery, req.query)));
    });
    router.get('/services/:id/reviews', optionalAuth(ctx.config), async (req, res) => {
      res.json(await reviews.listForService(idParam(req), req.user, parseQuery(pageQuery, req.query)));
    });
    return router;
  },
};
