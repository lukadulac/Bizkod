import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev A (supply side). Scope: services, photos, slots, discovery, guide list, favorites, admin service deactivation.
// Rules: docs/specs/0002-marketplace.md. Tickets: 07, 08, 10, 11 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/services/:id', ...).
export const servicesModule: FeatureModule = {
  name: 'services',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
