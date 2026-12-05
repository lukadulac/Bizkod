import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: admin user deactivation.
// Rules: docs/specs/0002-marketplace.md. Tickets: 19 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/users/:id', ...).
export const usersModule: FeatureModule = {
  name: 'users',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
