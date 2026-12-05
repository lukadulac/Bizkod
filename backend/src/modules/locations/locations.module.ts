import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { optionalAuth, requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createLocationsController } from './locations.controller.js';
import { approveCitySchema, mergeCitySchema, proposeCitySchema } from './locations.schemas.js';
import { createLocationsService } from './locations.service.js';

// Scope: countries, cities, admin city decisions. Rules: docs/specs/0002-marketplace.md ("Locations"). Ticket 03.
export const locationsModule: FeatureModule = {
  name: 'locations',
  router: (ctx: AppContext) => {
    const router = Router();
    const c = createLocationsController(createLocationsService(ctx));
    const admin = [requireAuth(ctx.config), requireRole('admin')];

    router.get('/countries', c.countries);
    router.get('/cities', optionalAuth(ctx.config), c.cities);
    router.post('/cities', requireAuth(ctx.config), requireRole('guide'), validate(proposeCitySchema), c.propose);

    router.get('/admin/cities', ...admin, c.adminList);
    router.post('/admin/cities/:id/approve', ...admin, validate(approveCitySchema), c.approve);
    router.post('/admin/cities/:id/merge', ...admin, validate(mergeCitySchema), c.merge);
    router.post('/admin/cities/:id/reject', ...admin, c.reject);
    return router;
  },
};
