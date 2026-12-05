import { createTool } from '@mastra/core/tools';
import type { RequestContext } from '@mastra/core/request-context';
import { z } from 'zod';
import type { AppContext } from '../../app-context.js';
import { createLocationsService } from '../locations/locations.service.js';
import { replaceFavoriteCategories } from '../profiles/profiles.service.js';
import { createDiscoveryService } from '../services/discovery.service.js';
import { createServicesService } from '../services/services.service.js';
import { freeSlotWhere } from '../services/slots.service.js';

/** A Service card as the search returns it; the app renders these under the reply. */
export type AssistantServiceCard = Awaited<ReturnType<ReturnType<typeof createDiscoveryService>['searchAnywhere']>>['services'][number];

/**
 * Per-request state the tools share, passed in Mastra's RequestContext:
 * - `userId` and `favoriteCategoryIds`: who is asking and what they like (ranked first);
 * - `seen`: every Service a tool returned in this request, by id;
 * - `shown`: the ids the model chose to show as cards (only ids in `seen` count);
 * - `profileUpdated`: the assistant saved the user's favorite categories.
 */
export interface AssistantRequestState {
  userId: string;
  favoriteCategoryIds: string[];
  seen: Map<string, AssistantServiceCard>;
  shown: string[];
  profileUpdated: boolean;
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

const RESULTS = 8;

/** The compact view the model reads. Ids stay so it can call other tools and `showServices`. */
function forModel(s: AssistantServiceCard, favorites: Set<string>) {
  return {
    id: s.id,
    title: s.title,
    city: s.city.name,
    price: money(s.priceAmount, s.currency),
    durationMinutes: s.durationMinutes,
    maxGuests: s.maxGuests,
    categories: s.categories.map((c) => c.name),
    matchesFavoriteCategories: s.categories.filter((c) => favorites.has(c.id)).map((c) => c.name),
    rating: s.rating,
    host: { id: s.guide.id, name: `${s.guide.firstName} ${s.guide.lastName}`, languages: s.guide.languages, rating: s.guide.rating },
    nextFreeSlotAt: s.nextSlotAt,
    cityTimezone: s.city.timezone,
  };
}

/**
 * Tools the assistant uses. They read the public marketplace in every city, plus one write: the
 * user's own favorite categories, when the user says what they like.
 */
export function createAssistantTools(ctx: AppContext) {
  const { prisma, clock, config } = ctx;
  const locations = createLocationsService(ctx);
  const discovery = createDiscoveryService(ctx);
  const services = createServicesService(ctx);

  const findCities = createTool({
    id: 'find-cities',
    description: 'Find cities where the app has experiences. Use it to turn a city name into a cityId. An empty query lists them all.',
    inputSchema: z.object({
      query: z.string().trim().max(100).describe('City name or part of it, e.g. "Belgr"; empty for all cities'),
    }),
    execute: async ({ query }) => {
      const cities = await locations.listCities(query ? { query } : {});
      return {
        cities: cities.slice(0, 30).map((c) => ({ id: c.id, name: c.name, country: c.country.name, timezone: c.timezone })),
      };
    },
  });

  const listCategories = createTool({
    id: 'list-categories',
    description:
      'List the categories: themes (food & drink, nightlife…) and audience tags (solo-friendly, family-friendly…), marking the user\'s favorites. Use their ids to filter a search.',
    inputSchema: z.object({}),
    execute: async (_input, context) => {
      const { favoriteCategoryIds } = state(context?.requestContext);
      const categories = await prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, kind: true },
      });
      return { categories: categories.map((c) => ({ ...c, favorite: favoriteCategoryIds.includes(c.id) })) };
    },
  });

  const searchServices = createTool({
    id: 'search-services',
    description:
      'Search bookable experiences in one city or in every city. Filter by categories, a date range, free text (words matched in title, description, host name and bio, city, categories), group size and price. ' +
      'By default the user\'s favorite categories rank first. Returns up to 8 with price (per booking, any group size), rating, host and the next free slot in the range.',
    inputSchema: z.object({
      cityId: z.uuid().optional().describe('From find-cities; leave out to search every city'),
      categoryIds: z.array(z.uuid()).max(10).optional().describe('From list-categories; a service matches if it has any of them'),
      dateFrom: z.iso.date().optional().describe('First local date, YYYY-MM-DD: only services with a free slot from this day'),
      dateTo: z.iso.date().optional().describe('Last local date, YYYY-MM-DD, inclusive. For one day, set dateFrom and dateTo to it'),
      text: z.string().trim().max(200).optional().describe('Free words, e.g. "rakija music", "bike fortress", "Jelena"'),
      guests: z.number().int().min(1).max(50).optional().describe('Group size'),
      maxPrice: z.number().min(0).optional().describe('Upper price limit for the booking, in the currency unit (e.g. 40 = 40 EUR)'),
      sort: z.enum(['best', 'rating', 'price', 'soonest']).optional().describe('best (default): favorite categories first, then rating'),
    }),
    execute: async (input, context) => {
      const current = state(context?.requestContext);
      const result = await discovery.searchAnywhere({
        cityIds: input.cityId ? [input.cityId] : undefined,
        categoryIds: input.categoryIds,
        from: input.dateFrom,
        to: input.dateTo,
        text: input.text,
        guests: input.guests,
        maxPrice: input.maxPrice === undefined ? undefined : Math.round(input.maxPrice * 100),
        preferredCategoryIds: current.favoriteCategoryIds,
        sort: input.sort,
        limit: RESULTS,
      });
      for (const s of result.services) current.seen.set(s.id, s);
      const favorites = new Set(current.favoriteCategoryIds);
      return { total: result.total, services: result.services.map((s) => forModel(s, favorites)) };
    },
  });

  const searchHosts = createTool({
    id: 'search-hosts',
    description:
      'Find hosts (the locals who run experiences) by name, words in their bio or experience titles, a language they speak, or a city. Returns each host with their bio and their experiences.',
    inputSchema: z.object({
      text: z.string().trim().max(200).optional().describe('e.g. "Jelena", "photographer", "cook", "wine"'),
      cityId: z.uuid().optional().describe('Only hosts with experiences in this city'),
      language: z.string().trim().toLowerCase().regex(/^[a-z]{2}$/).optional().describe('ISO 639-1, e.g. "de"'),
    }),
    execute: async (input, context) => {
      const current = state(context?.requestContext);
      const hosts = await discovery.searchHosts({ ...input, limit: 6 });
      if (!hosts.length) return { hosts: [] };
      const theirs = await discovery.searchAnywhere({
        guideIds: hosts.map((h) => h.id),
        cityIds: input.cityId ? [input.cityId] : undefined,
        preferredCategoryIds: current.favoriteCategoryIds,
        limit: 30,
      });
      for (const s of theirs.services) current.seen.set(s.id, s);
      const favorites = new Set(current.favoriteCategoryIds);
      return {
        hosts: hosts.map((h) => ({
          id: h.id,
          name: `${h.firstName} ${h.lastName}`,
          bio: h.bio,
          languages: h.languages,
          from: h.homeCountry,
          rating: h.rating,
          experiences: theirs.services.filter((s) => s.guide.id === h.id).map((s) => forModel(s, favorites)),
        })),
      };
    },
  });

  const getService = createTool({
    id: 'get-service',
    description:
      'Read one experience in full: description, meeting point, city, the host and their bio, recent reviews and the next free slots. Use it before answering detailed questions.',
    inputSchema: z.object({ serviceId: z.uuid() }),
    execute: async ({ serviceId }) => {
      try {
        // No viewer: the public view, the same a logged-out visitor would see.
        const s = await services.get(serviceId);
        const [host, reviews, slots] = await Promise.all([
          prisma.profile.findUnique({ where: { userId: s.guide.id }, select: { bio: true } }),
          prisma.review.findMany({
            where: { serviceId, direction: 'tourist_to_guide', publishedAt: { not: null } },
            orderBy: { publishedAt: 'desc' },
            take: 3,
            select: { rating: true, comment: true },
          }),
          prisma.serviceSlot.findMany({
            where: { ...freeSlotWhere(clock.now(), config.bookingMinLeadHours), serviceId },
            orderBy: { startsAt: 'asc' },
            take: 5,
            select: { startsAt: true, endsAt: true },
          }),
        ]);
        return {
          id: s.id,
          title: s.title,
          description: s.description,
          meetingPoint: s.meetingPoint,
          city: s.city.name,
          cityTimezone: s.city.timezone,
          price: money(s.priceAmount, s.currency),
          durationMinutes: s.durationMinutes,
          maxGuests: s.maxGuests,
          categories: s.categories.map((c) => c.name),
          rating: s.rating,
          host: { id: s.guide.id, name: `${s.guide.firstName} ${s.guide.lastName}`, languages: s.guide.languages, rating: s.guide.rating, bio: host?.bio ?? null },
          recentReviews: reviews,
          nextFreeSlots: slots,
        };
      } catch {
        return { error: 'Service not found.' };
      }
    },
  });

  const saveFavoriteCategories = createTool({
    id: 'save-favorite-categories',
    description:
      "Save the user's favorite categories on their profile (the app then lists them first). Only after the user said what they like or agreed to your suggestion. mode add keeps the existing ones.",
    inputSchema: z.object({
      categoryIds: z.array(z.uuid()).min(1).max(10).describe('From list-categories, most important first'),
      mode: z.enum(['replace', 'add']).default('add'),
    }),
    execute: async ({ categoryIds, mode }, context) => {
      const current = state(context?.requestContext);
      const known = await prisma.category.findMany({ where: { id: { in: categoryIds }, isActive: true }, select: { id: true, name: true } });
      const valid = categoryIds.filter((id) => known.some((k) => k.id === id));
      if (!valid.length) return { error: 'Unknown categories. Use ids from list-categories.' };
      const next = [...new Set(mode === 'add' ? [...current.favoriteCategoryIds, ...valid] : valid)].slice(0, 10);
      await prisma.$transaction((tx) => replaceFavoriteCategories(tx, current.userId, next));
      current.favoriteCategoryIds = next;
      current.profileUpdated = true;
      return { saved: next.length, added: known.map((k) => k.name) };
    },
  });

  const showServices = createTool({
    id: 'show-services',
    description:
      'Show experiences to the user as cards with their photo under your reply. Call it once with the ones you recommend, best first. Only ids returned by search-services or search-hosts in this turn work.',
    inputSchema: z.object({ serviceIds: z.array(z.uuid()).min(1).max(6) }),
    execute: async ({ serviceIds }, context) => {
      const current = state(context?.requestContext);
      const valid = serviceIds.filter((id) => current.seen.has(id));
      current.shown = [...new Set(valid)];
      return { shown: current.shown.length, ignored: serviceIds.length - valid.length };
    },
  });

  return { findCities, listCategories, searchServices, searchHosts, getService, saveFavoriteCategories, showServices };
}
