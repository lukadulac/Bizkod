import { Router } from 'express';
import type { z } from 'zod';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam, parseQuery } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { adminReportsQuery, createReportSchema, dismissReportSchema, resolveReportSchema, type CreateReportInput } from './reports.schemas.js';
import { createReportsService } from './reports.service.js';

// Scope: reports by users, admin report handling (including no-show outcomes).
// Rules: spec 0002 "Reports and admin", "Bookings" (no-show). Ticket 18.
export const reportsModule: FeatureModule = {
  name: 'reports',
  router: (ctx: AppContext) => {
    const router = Router();
    const reports = createReportsService(ctx);
    const admin = [requireAuth(ctx.config), requireRole('admin')];

    router.post('/reports', requireAuth(ctx.config), createRateLimiter(ctx.config), validate(createReportSchema), async (req, res) => {
      res.status(201).json({ report: await reports.create(caller(req), req.body as CreateReportInput) });
    });
    router.get('/admin/reports', ...admin, async (req, res) => {
      res.json({ reports: await reports.adminList(parseQuery(adminReportsQuery, req.query).status) });
    });
    router.post('/admin/reports/:id/resolve', ...admin, validate(resolveReportSchema), async (req, res) => {
      res.json({ report: await reports.resolve(idParam(req), caller(req).id, req.body as z.infer<typeof resolveReportSchema>) });
    });
    router.post('/admin/reports/:id/dismiss', ...admin, validate(dismissReportSchema), async (req, res) => {
      const { adminNote } = req.body as z.infer<typeof dismissReportSchema>;
      res.json({ report: await reports.dismiss(idParam(req), caller(req).id, adminNote) });
    });
    return router;
  },
};
