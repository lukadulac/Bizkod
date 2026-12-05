import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: two-way blind reviews and review photos.
// Rules: docs/specs/0002-marketplace.md. Tickets: 16, 17 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/reviews/:id', ...).
export const reviewsModule: FeatureModule = {
  name: 'reviews',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
