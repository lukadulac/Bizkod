import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: categories.
// Rules: docs/specs/0002-marketplace.md. Tickets: 03 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/categories/:id', ...).
export const categoriesModule: FeatureModule = {
  name: 'categories',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
