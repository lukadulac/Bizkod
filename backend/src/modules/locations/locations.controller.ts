import type { Request, Response } from 'express';
import { caller, idParam, parseQuery } from '../../lib/http.js';
import { adminCitiesQuery, listCitiesQuery, type ProposeCityInput } from './locations.schemas.js';
import type { LocationsService } from './locations.service.js';

export function createLocationsController(service: LocationsService) {
  return {
    async countries(_req: Request, res: Response) {
      res.json({ countries: await service.listCountries() });
    },
    async cities(req: Request, res: Response) {
      res.json({ cities: await service.listCities(parseQuery(listCitiesQuery, req.query), req.user) });
    },
    async propose(req: Request, res: Response) {
      res.status(201).json({ city: await service.proposeCity(caller(req).id, req.body as ProposeCityInput) });
    },
    async adminList(req: Request, res: Response) {
      const { status } = parseQuery(adminCitiesQuery, req.query);
      res.json({ cities: await service.adminListCities(status) });
    },
    async approve(req: Request, res: Response) {
      res.json({ city: await service.approveCity(caller(req).id, idParam(req), (req.body as { timezone?: string }).timezone) });
    },
    async merge(req: Request, res: Response) {
      res.json({ city: await service.mergeCity(caller(req).id, idParam(req), (req.body as { targetCityId: string }).targetCityId) });
    },
    async reject(req: Request, res: Response) {
      res.json({ city: await service.rejectCity(caller(req).id, idParam(req)) });
    },
  };
}
