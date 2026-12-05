import { Router } from 'express';
import { z } from 'zod';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createSubscriptionsService } from './subscriptions.service.js';

// Scope: publishing (first payment), pause/resume, paying and changing the card of a subscription,
// renewal job. Rules: spec 0002 "Services" (statuses) and "Subscriptions". Tickets 09, 11.
const cardBody = z.object({ paymentMethodId: z.uuid() });
const optionalCardBody = z.object({ paymentMethodId: z.uuid().optional() });

export const subscriptionsModule: FeatureModule = {
  name: 'subscriptions',
  router: (ctx: AppContext) => {
    const router = Router();
    const service = createSubscriptionsService(ctx);
    const guide = [requireAuth(ctx.config), requireRole('guide')];

    router.post('/services/:id/publish', ...guide, validate(cardBody), async (req, res) => {
      res.json({ service: await service.publish(caller(req).id, idParam(req), (req.body as z.infer<typeof cardBody>).paymentMethodId) });
    });
    router.post('/services/:id/pause', ...guide, async (req, res) => {
      res.json({ service: await service.pause(caller(req).id, idParam(req)) });
    });
    router.post('/services/:id/resume', ...guide, async (req, res) => {
      res.json({ service: await service.resume(caller(req).id, idParam(req)) });
    });
    router.post('/subscriptions/:id/pay', ...guide, validate(optionalCardBody), async (req, res) => {
      res.json({ service: await service.payNow(caller(req).id, idParam(req), (req.body as z.infer<typeof optionalCardBody>).paymentMethodId) });
    });
    router.put('/subscriptions/:id/payment-method', ...guide, validate(cardBody), async (req, res) => {
      res.json({ service: await service.changeCard(caller(req).id, idParam(req), (req.body as z.infer<typeof cardBody>).paymentMethodId) });
    });
    return router;
  },
};
