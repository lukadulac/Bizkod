import { Router } from 'express';
import type { AppContext } from '../app-context.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { runAllJobs } from './runner.js';

// POST /api/admin/jobs/run: runs every job once (demo and tests). Admin only.
export function createJobsRouter(ctx: AppContext): Router {
  const router = Router();
  router.post('/admin/jobs/run', requireAuth(ctx.config), requireRole('admin'), async (_req, res) => {
    res.json({ jobs: await runAllJobs(ctx) });
  });
  return router;
}
