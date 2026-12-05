import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: cards, the charge and refund core (ADR 0005).
// Rules: docs/specs/0002-marketplace.md. Tickets: 04 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/payments/:id', ...).
export const paymentsModule: FeatureModule = {
  name: 'payments',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
