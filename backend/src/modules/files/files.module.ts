import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Owner: Dev A (supply side). Scope: uploads, serving stored files, attach and cleanup (ADR 0006).
// Rules: docs/specs/0002-marketplace.md. Tickets: 05 (.scratch/marketplace-backend/issues).
// Routes use full paths (they are mounted under /api), e.g. router.get('/files/:id', ...).
export const filesModule: FeatureModule = {
  name: 'files',
  router: (_ctx: AppContext) => {
    const router = Router();
    return router;
  },
};
