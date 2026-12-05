import { Router } from 'express';
import { z } from 'zod';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { idParam, parseQuery } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { createUsersService } from './users.service.js';

// Scope: admin user list and user deactivation. Rules: spec 0002 "Reports and admin". Ticket 19.
const listQuery = z.object({ query: z.string().trim().max(100).optional() });

export const usersModule: FeatureModule = {
  name: 'users',
  router: (ctx: AppContext) => {
    const router = Router();
    const users = createUsersService(ctx);
    const admin = [requireAuth(ctx.config), requireRole('admin')];

    router.get('/admin/users', ...admin, async (req, res) => {
      res.json({ users: await users.adminList(parseQuery(listQuery, req.query).query) });
    });
    router.post('/admin/users/:id/deactivate', ...admin, async (req, res) => {
      res.json(await users.deactivate(idParam(req)));
    });
    return router;
  },
};
