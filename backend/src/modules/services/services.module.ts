import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { optionalAuth, requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createServicesController } from './services.controller.js';
import { caller, idParam } from '../../lib/http.js';
import { createSubscriptionsService } from '../subscriptions/subscriptions.service.js';
import { createServicesService } from './services.service.js';
import { addSlotsSchema, createServiceSchema, updateServiceSchema } from './services.schemas.js';

// Scope: Services (drafts, edit, view), photos, slots, discovery, guide list, favorites, admin
// Service deactivation. Rules: spec 0002 "Services", "Slots". Tickets 07, 08, 10, 11.
export const servicesModule: FeatureModule = {
  name: 'services',
  router: (ctx: AppContext) => {
    const router = Router();
    const c = createServicesController(ctx);
    const guide = [requireAuth(ctx.config), requireRole('guide')];

    const tourist = [requireAuth(ctx.config), requireRole('tourist')];

    router.get('/services', c.search);
    router.get('/guides', c.guides);
    router.get('/favorites', ...tourist, c.favorites);
    router.put('/favorites/:serviceId', ...tourist, c.addFavorite);
    router.delete('/favorites/:serviceId', ...tourist, c.removeFavorite);

    router.post('/services', ...guide, validate(createServiceSchema), c.create);
    router.get('/services/mine', ...guide, c.mine);
    router.get('/services/:id', optionalAuth(ctx.config), c.get);
    router.patch('/services/:id', ...guide, validate(updateServiceSchema), c.update);

    router.get('/services/:id/slots', optionalAuth(ctx.config), c.listSlots);
    router.post('/services/:id/slots', ...guide, validate(addSlotsSchema), c.addSlots);
    router.delete('/slots/:id', ...guide, c.removeSlot);

    // Admin: archived and the subscription canceled; existing paid Bookings still happen.
    router.post('/admin/services/:id/deactivate', requireAuth(ctx.config), requireRole('admin'), async (req, res) => {
      const id = idParam(req);
      await createSubscriptionsService(ctx).deactivateService(id);
      res.json({ service: await createServicesService(ctx).get(id, caller(req)) });
    });
    return router;
  },
};
