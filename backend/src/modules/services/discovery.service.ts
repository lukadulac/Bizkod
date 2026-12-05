import type { AppContext } from '../../app-context.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { Errors } from '../../lib/errors.js';
import { localDayRange } from '../../lib/timezone.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';
import type { GuidesQuery, SearchQuery } from './services.schemas.js';
import { SERVICE_CARD_INCLUDE, serviceCard } from './service-view.js';
import { freeSlotWhere } from './slots.service.js';

/** Search works on one city at a time, so sorting in memory over at most this many rows is fine. */
const MAX_CITY_RESULTS = 1000;

const average = (sum: number, count: number) => (count > 0 ? sum / count : -1);

/** Services visible to the public: active, of a Guide who isn't deactivated. */
const PUBLIC_SERVICE: Prisma.ServiceWhereInput = { status: 'active', guide: { deactivatedAt: null } };

export function createDiscoveryService({ prisma, clock, config }: AppContext) {
  return {
    /** The map search (spec 0002, "Services": Search). */
    async searchServices(q: SearchQuery) {
      const city = await prisma.city.findUnique({ where: { id: q.cityId } });
      if (!city) throw Errors.notFound();
      const now = clock.now();
      const free = freeSlotWhere(now, config.bookingMinLeadHours);

      const where: Prisma.ServiceWhereInput = { ...PUBLIC_SERVICE, cityId: q.cityId };
      const and: Prisma.ServiceWhereInput[] = [];
      if (q.categoryIds?.length) and.push({ categories: { some: { categoryId: { in: q.categoryIds } } } });
      if (q.guests) and.push({ maxGuests: { gte: q.guests } });
      if (q.minPrice !== undefined) and.push({ priceAmount: { gte: q.minPrice } });
      if (q.maxPrice !== undefined) and.push({ priceAmount: { lte: q.maxPrice } });
      if (q.north !== undefined && q.south !== undefined && q.east !== undefined && q.west !== undefined) {
        and.push({ latitude: { gte: q.south, lte: q.north } });
        // A box across the antimeridian has west > east.
        and.push(q.west <= q.east ? { longitude: { gte: q.west, lte: q.east } } : { OR: [{ longitude: { gte: q.west } }, { longitude: { lte: q.east } }] });
      }
      if (q.date) {
        // "Has a free Slot on that local date" in the city's time zone.
        const day = localDayRange(q.date, city.timezone ?? 'UTC');
        const earliest = free.startsAt as { gte: Date };
        const from = day.start > earliest.gte ? day.start : earliest.gte;
        and.push({ slots: { some: { ...free, startsAt: { gte: from, lt: day.end } } } });
      }
      if (and.length) where.AND = and;

      const services = await prisma.service.findMany({
        where,
        include: { ...SERVICE_CARD_INCLUDE, guide: { include: USER_BLOCK_INCLUDE } },
        take: MAX_CITY_RESULTS,
      });

      const nextSlots = await prisma.serviceSlot.findMany({
        where: { ...free, serviceId: { in: services.map((s) => s.id) } },
        orderBy: { startsAt: 'asc' },
        distinct: ['serviceId'],
        select: { serviceId: true, startsAt: true },
      });
      const nextSlotAt = new Map(nextSlots.map((s) => [s.serviceId, s.startsAt]));

      const rows = services.map((s) => ({ ...serviceCard(s), guide: userBlock(s.guide), nextSlotAt: nextSlotAt.get(s.id) ?? null, _s: s }));
      const byNewest = (a: (typeof rows)[number], b: (typeof rows)[number]) => (b._s.publishedAt?.getTime() ?? 0) - (a._s.publishedAt?.getTime() ?? 0);
      rows.sort((a, b) => {
        if (q.sort === 'price') return a.priceAmount - b.priceAmount || byNewest(a, b);
        if (q.sort === 'soonest') {
          const ta = a.nextSlotAt?.getTime() ?? Infinity;
          const tb = b.nextSlotAt?.getTime() ?? Infinity;
          return ta - tb || byNewest(a, b);
        }
        return average(b._s.ratingSum, b._s.ratingCount) - average(a._s.ratingSum, a._s.ratingCount) || b._s.ratingCount - a._s.ratingCount || byNewest(a, b);
      });
      return {
        total: rows.length,
        services: rows.slice(q.offset, q.offset + q.limit).map(({ _s, ...row }) => row),
      };
    },

    /** Guides with at least one active Service in the city (spec 0002, "Guide list"). */
    async listGuides(q: GuidesQuery) {
      const inCity: Prisma.ServiceWhereInput = { cityId: q.cityId, status: 'active', ...(q.categoryId && { categories: { some: { categoryId: q.categoryId } } }) };
      const guides = await prisma.user.findMany({
        where: {
          role: 'guide',
          deactivatedAt: null,
          services: { some: inCity },
          ...(q.language && { profile: { languages: { has: q.language } } }),
        },
        include: { ...USER_BLOCK_INCLUDE, _count: { select: { services: { where: inCity } } } },
        take: MAX_CITY_RESULTS,
      });
      const rows = guides
        .map((g) => ({ ...userBlock(g), bio: g.profile?.bio ?? null, activeServicesCount: g._count.services, _g: g }))
        .sort((a, b) => {
          const ra = average(a._g.profile?.ratingSum ?? 0, a._g.profile?.ratingCount ?? 0);
          const rb = average(b._g.profile?.ratingSum ?? 0, b._g.profile?.ratingCount ?? 0);
          return rb - ra || b.rating.count - a.rating.count || b.activeServicesCount - a.activeServicesCount;
        });
      return { total: rows.length, guides: rows.slice(q.offset, q.offset + q.limit).map(({ _g, ...row }) => row) };
    },

    /** Idempotent. Only a visible Service can be added; one already saved stays saved. */
    async addFavorite(userId: string, serviceId: string) {
      const existing = await prisma.favorite.findUnique({ where: { userId_serviceId: { userId, serviceId } } });
      if (existing) return;
      const service = await prisma.service.findFirst({ where: { id: serviceId, ...PUBLIC_SERVICE } });
      if (!service) throw Errors.notFound();
      await prisma.favorite.createMany({ data: [{ userId, serviceId, createdAt: clock.now() }], skipDuplicates: true });
    },

    async removeFavorite(userId: string, serviceId: string) {
      await prisma.favorite.deleteMany({ where: { userId, serviceId } });
    },

    /** Saved Services, newest first. Ones no longer active are marked unavailable, with minimal data. */
    async listFavorites(userId: string) {
      const favorites = await prisma.favorite.findMany({
        where: { userId },
        include: { service: { include: { ...SERVICE_CARD_INCLUDE, guide: { include: USER_BLOCK_INCLUDE } } } },
        orderBy: { createdAt: 'desc' },
      });
      return favorites.map(({ service, createdAt }) => {
        const available = service.status === 'active' && !service.guide.deactivatedAt;
        return available
          ? { savedAt: createdAt, available, service: { ...serviceCard(service), guide: userBlock(service.guide) } }
          : { savedAt: createdAt, available, note: 'This experience is no longer available.', service: { id: service.id, title: service.title } };
      });
    },
  };
}

