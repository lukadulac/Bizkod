import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { addCardSchema, type AddCardInput } from './payments.schemas.js';
import { createPaymentsService } from './payments.service.js';

// Scope: saved cards (routes below) and the charge and refund core used by subscriptions and
// bookings (payments.service.ts). Rules: spec 0002 "Payments", ADR 0005. Ticket 04.
// Card numbers and CVCs are passed straight to the provider and never stored or logged.
export const paymentsModule: FeatureModule = {
  name: 'payments',
  router: (ctx: AppContext) => {
    const router = Router();
    const service = createPaymentsService(ctx);
    const auth = requireAuth(ctx.config);

    router.post('/payments/methods', auth, createRateLimiter(ctx.config, { multiplier: 2 }), validate(addCardSchema), async (req, res) => {
      res.status(201).json({ card: await service.addCard(caller(req).id, req.body as AddCardInput) });
    });
    router.get('/payments/methods', auth, async (req, res) => {
      res.json({ cards: await service.listCards(caller(req).id) });
    });
    router.put('/payments/methods/:id/default', auth, async (req, res) => {
      res.json({ cards: await service.setDefault(caller(req).id, idParam(req)) });
    });
    router.delete('/payments/methods/:id', auth, async (req, res) => {
      await service.removeCard(caller(req).id, idParam(req));
      res.status(204).end();
    });
    return router;
  },
};
