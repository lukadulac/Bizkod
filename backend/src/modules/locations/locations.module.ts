import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: countries, cities, admin city decisions.
// Rules: docs/specs/0002-marketplace.md. Tickets: 03 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/locations/:id', ...).
export const locationsModule: FeatureModule = {
  name: 'locations',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
