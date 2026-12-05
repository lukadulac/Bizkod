import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev A (supply side). Scope: profiles, public profile, guide contact.
// Rules: docs/specs/0002-marketplace.md. Tickets: 06 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/profiles/:id', ...).
export const profilesModule: FeatureModule = {
  name: 'profiles',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
