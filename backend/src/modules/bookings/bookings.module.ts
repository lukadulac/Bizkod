import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller, idParam, parseQuery } from '../../lib/http.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { listBookingsQuery, reserveSchema, type ReserveInput } from './bookings.schemas.js';
import { createBookingsService } from './bookings.service.js';

// Scope: reserve, accept/decline, pay, cancel and refunds, no-show, lists, contact reveal, guide
// earnings, booking jobs. Rules: spec 0002 "Bookings". Tickets 12-15.
export const bookingsModule: FeatureModule = {
  name: 'bookings',
  router: (ctx: AppContext) => {
    const router = Router();
    const bookings = createBookingsService(ctx);
    const auth = requireAuth(ctx.config);

    router.post('/bookings', auth, requireRole('tourist'), validate(reserveSchema), async (req, res) => {
      res.status(201).json({ booking: await bookings.reserve(caller(req).id, req.body as ReserveInput) });
    });
    router.get('/bookings', auth, async (req, res) => {
      res.json(await bookings.list(caller(req), parseQuery(listBookingsQuery, req.query)));
    });
    router.get('/bookings/:id', auth, async (req, res) => {
      res.json({ booking: await bookings.get(idParam(req), caller(req)) });
    });
    return router;
  },
};
