import { createTool } from '@mastra/core/tools';
import type { RequestContext } from '@mastra/core/request-context';
import { z } from 'zod';
import type { AppContext } from '../../app-context.js';
import { createLocationsService } from '../locations/locations.service.js';
import { createDiscoveryService } from '../services/discovery.service.js';
import { createServicesService } from '../services/services.service.js';
import { searchQuery } from '../services/services.schemas.js';

/** A Service card as the search returns it; the app renders these under the reply. */
export type AssistantServiceCard = Awaited<ReturnType<ReturnType<typeof createDiscoveryService>['searchServices']>>['services'][number];

/**
 * Per-request state the tools share, passed in Mastra's RequestContext:
 * - `seen`: every Service a tool returned in this request, by id;
 * - `shown`: the ids the model chose to show as cards (only ids in `seen` count).
 */
export interface AssistantRequestState {
  seen: Map<string, AssistantServiceCard>;
  shown: string[];
}
export const STATE_KEY = 'assistant';

function state(requestContext: RequestContext | undefined): AssistantRequestState {
  const value = requestContext?.get(STATE_KEY) as AssistantRequestState | undefined;
  // Tools are only called through AssistantService, which always sets it.
  if (!value) throw new Error('Assistant request state is missing.');
  return value;
}

/** Money is stored in minor units; the model gets a readable amount. */
const money = (amount: number, currency: string) => `${(amount / 100).toFixed(2)} ${currency}`;

/** The compact view the model reads. Ids stay so it can call other tools and `showServices`. */
function forModel(s: AssistantServiceCard) {
  return {
    id: s.id,
    title: s.title,
    pricePerPerson: money(s.priceAmount, s.currency),
    durationMinutes: s.durationMinutes,
    maxGuests: s.maxGuests,
    categories: s.categories.map((c) => c.name),
    rating: s.rating,
    guide: { firstName: s.guide.firstName, languages: s.guide.languages, rating: s.guide.rating },
    nextFreeSlotAt: s.nextSlotAt,
  };
}

/** Tools the assistant uses to read the marketplace. Read-only and public data only. */
export function createAssistantTools(ctx: AppContext) {
  const locations = createLocationsService(ctx);
  const discovery = createDiscoveryService(ctx);
  const services = createServicesService(ctx);

  const findCities = createTool({
    id: 'find-cities',
    description: 'Find cities where the app has experiences. Use it to turn a city name into a cityId before searching.',
    inputSchema: z.object({
      query: z.string().trim().min(1).max(100).describe('City name or part of it, e.g. "Belgr"'),
    }),
    execute: async ({ query }) => {
      const cities = await locations.listCities({ query });
      return {
        cities: cities.slice(0, 10).map((c) => ({ id: c.id, name: c.name, country: c.country.name, timezone: c.timezone })),
      };
    },
  });

  const listCategories = createTool({
    id: 'list-categories',
    description:
      'List the categories: themes (food & drink, nightlife…) and audience tags (solo-friendly, family-friendly…). Use their ids to filter a search.',
    inputSchema: z.object({}),
    execute: async () => {
      const categories = await ctx.prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, kind: true },
      });
      return { categories };
    },
  });

  const searchServices = createTool({
    id: 'search-services',
    description:
      'Search the bookable experiences in one city. Returns the best matches with price per person, rating, the guide and the next free slot.',
    inputSchema: z.object({
      cityId: z.uuid().describe('From find-cities, or the city the user is viewing'),
      categoryIds: z.array(z.uuid()).max(10).optional().describe('From list-categories; a service matches if it has any of them'),
      date: z.iso.date().optional().describe('Only services with a free slot on this local date, YYYY-MM-DD'),
      guests: z.number().int().min(1).max(50).optional().describe('Group size'),
      maxPricePerPerson: z.number().min(0).optional().describe('Upper price limit per person, in the currency unit (e.g. 40 = 40 EUR)'),
      sort: z.enum(['rating', 'price', 'soonest']).optional(),
    }),
    execute: async (input, context) => {
      const { seen } = state(context?.requestContext);
      const query = searchQuery.parse({
        cityId: input.cityId,
        categoryIds: input.categoryIds,
        date: input.date,
        guests: input.guests,
        maxPrice: input.maxPricePerPerson === undefined ? undefined : Math.round(input.maxPricePerPerson * 100),
        sort: input.sort,
        limit: 8,
      });
      try {
        const result = await discovery.searchServices(query);
        for (const s of result.services) seen.set(s.id, s);
        return { total: result.total, services: result.services.map(forModel) };
      } catch {
        return { total: 0, services: [], error: 'City not found. Use find-cities to get a valid cityId.' };
      }
    },
  });

  const getService = createTool({
    id: 'get-service',
    description: 'Read one experience in full: description, meeting point, city and the guide. Use it before answering detailed questions.',
    inputSchema: z.object({ serviceId: z.uuid() }),
    execute: async ({ serviceId }) => {
      try {
        // No viewer: the public view, the same a logged-out visitor would see.
        const s = await services.get(serviceId);
        return {
          id: s.id,
          title: s.title,
          description: s.description,
          meetingPoint: s.meetingPoint,
          city: s.city.name,
          pricePerPerson: money(s.priceAmount, s.currency),
          durationMinutes: s.durationMinutes,
          maxGuests: s.maxGuests,
          categories: s.categories.map((c) => c.name),
          rating: s.rating,
          guide: { firstName: s.guide.firstName, languages: s.guide.languages, rating: s.guide.rating },
        };
      } catch {
        return { error: 'Service not found.' };
      }
    },
  });

  const showServices = createTool({
    id: 'show-services',
    description:
      'Show experiences to the user as tappable cards under your reply. Call it once with the ones you recommend, best first. Only ids returned by search-services work.',
    inputSchema: z.object({ serviceIds: z.array(z.uuid()).min(1).max(6) }),
    execute: async ({ serviceIds }, context) => {
      const current = state(context?.requestContext);
      const valid = serviceIds.filter((id) => current.seen.has(id));
      current.shown = [...new Set(valid)];
      return { shown: current.shown.length, ignored: serviceIds.length - valid.length };
    },
  });

  return { findCities, listCategories, searchServices, getService, showServices };
}
