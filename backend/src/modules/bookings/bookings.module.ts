import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: reserve, accept, decline, pay, cancel, contact reveal, earnings, no-show.
// Rules: docs/specs/0002-marketplace.md. Tickets: 12, 13, 14, 15 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/bookings/:id', ...).
export const bookingsModule: FeatureModule = {
  name: 'bookings',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
