import type { Request, Response } from 'express';
import type { AppContext } from '../../app-context.js';
import { caller, idParam } from '../../lib/http.js';
import type { CreateServiceInput, UpdateServiceInput } from './services.schemas.js';
import { createServicesService } from './services.service.js';

export function createServicesController(ctx: AppContext) {
  const services = createServicesService(ctx);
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
  };
}
