import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev B (demand side). Scope: reports and admin report handling.
// Rules: docs/specs/0002-marketplace.md. Tickets: 18 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/reports/:id', ...).
export const reportsModule: FeatureModule = {
  name: 'reports',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
