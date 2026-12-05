import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev A (supply side). Scope: publish, pause, resume, renewal, pay now, change card.
// Rules: docs/specs/0002-marketplace.md. Tickets: 09, 11 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/subscriptions/:id', ...).
export const subscriptionsModule: FeatureModule = {
  name: 'subscriptions',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
