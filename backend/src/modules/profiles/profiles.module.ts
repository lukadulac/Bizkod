import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { updateProfileSchema, type UpdateProfileInput } from './profiles.schemas.js';
import { createProfilesService } from './profiles.service.js';

// Scope: own profile (with private contact), avatar, public profile. Rules: spec 0002 "Profiles". Ticket 06.
export const profilesModule: FeatureModule = {
  name: 'profiles',
  router: (ctx: AppContext) => {
    const router = Router();
    const service = createProfilesService(ctx);
    const auth = requireAuth(ctx.config);

    router.get('/profiles/me', auth, async (req, res) => {
      res.json({ profile: await service.getOwn(caller(req).id) });
    });
    router.put('/profiles/me', auth, validate(updateProfileSchema), async (req, res) => {
      res.json({ profile: await service.updateOwn(caller(req).id, req.body as UpdateProfileInput) });
    });
    router.get('/users/:id/profile', async (req, res) => {
      res.json({ profile: await service.getPublic(idParam(req)) });
    });
    return router;
  },
};
