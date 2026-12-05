import type { Request, Response } from 'express';
import type { AppContext } from '../../app-context.js';
import { caller, idParam, parseQuery } from '../../lib/http.js';
import { guidesQuery, searchQuery, slotsQuery, type AddSlotsInput, type CreateServiceInput, type UpdateServiceInput } from './services.schemas.js';
import { createServicesService } from './services.service.js';
import { createSlotsService } from './slots.service.js';
import { createDiscoveryService } from './discovery.service.js';

export function createServicesController(ctx: AppContext) {
  const services = createServicesService(ctx);
  const slots = createSlotsService(ctx);
  const discovery = createDiscoveryService(ctx);
  return {
    async create(req: Request, res: Response) {
      res.status(201).json({ service: await services.create(caller(req).id, req.body as CreateServiceInput) });
    },
    async update(req: Request, res: Response) {
      res.json({ service: await services.update(caller(req).id, idParam(req), req.body as UpdateServiceInput) });
    },
    async mine(req: Request, res: Response) {
      res.json({ services: await services.listMine(caller(req).id) });
    },
    async get(req: Request, res: Response) {
      res.json({ service: await services.get(idParam(req), req.user) });
    },
    async search(req: Request, res: Response) {
      res.json(await discovery.searchServices(parseQuery(searchQuery, req.query)));
    },
    async guides(req: Request, res: Response) {
      res.json(await discovery.listGuides(parseQuery(guidesQuery, req.query)));
    },
    async addFavorite(req: Request, res: Response) {
      await discovery.addFavorite(caller(req).id, idParam(req, 'serviceId'));
      res.status(204).end();
    },
    async removeFavorite(req: Request, res: Response) {
      await discovery.removeFavorite(caller(req).id, idParam(req, 'serviceId'));
      res.status(204).end();
    },
    async favorites(req: Request, res: Response) {
      res.json({ favorites: await discovery.listFavorites(caller(req).id) });
    },
    async addSlots(req: Request, res: Response) {
      res.status(201).json({ slots: await slots.add(caller(req).id, idParam(req), req.body as AddSlotsInput) });
    },
    async removeSlot(req: Request, res: Response) {
      await slots.remove(caller(req).id, idParam(req));
      res.status(204).end();
    },
    async listSlots(req: Request, res: Response) {
      res.json({ slots: await slots.list(idParam(req), parseQuery(slotsQuery, req.query), req.user) });
    },
  };
}
