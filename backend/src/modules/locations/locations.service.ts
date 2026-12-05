import type { AppContext } from '../../app-context.js';
import { Prisma, type City, type Country } from '../../generated/prisma/client.js';
import type { Role } from '../../generated/prisma/enums.js';
import { Errors } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import type { ProposeCityInput } from './locations.schemas.js';

export function cityView(city: City & { country: Country }) {
  return {
    id: city.id,
    name: city.name,
    slug: city.slug,
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone,
    status: city.status,
    country: { id: city.country.id, code: city.country.code, name: city.country.name },
  };
}

export function createLocationsService({ prisma, clock }: AppContext) {
  async function findCity(id: string) {
    const city = await prisma.city.findUnique({ where: { id }, include: { country: true } });
    if (!city) throw Errors.notFound();
    return city;
  }

  /** Atomic status change from `pending`: a city decided twice at once is refused once. */
  async function decide(tx: Prisma.TransactionClient, id: string, data: Prisma.CityUncheckedUpdateManyInput) {
    const { count } = await tx.city.updateMany({ where: { id, status: 'pending' }, data });
    if (count !== 1) throw Errors.invalidState('Only a pending city can be decided.');
  }

  return {
    async listCountries() {
      return prisma.country.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, code: true, name: true, defaultTimezone: true },
      });
    },

    /** Approved cities; a Guide also sees the cities they proposed that are still pending. */
    async listCities(filter: { query?: string; countryCode?: string }, viewer?: { id: string; role: Role }) {
      const visible: Prisma.CityWhereInput[] = [{ status: 'approved' }];
      if (viewer?.role === 'guide') visible.push({ status: 'pending', proposedById: viewer.id });
      const cities = await prisma.city.findMany({
        where: {
          OR: visible,
          ...(filter.query && { name: { contains: filter.query, mode: 'insensitive' } }),
          ...(filter.countryCode && { country: { code: filter.countryCode } }),
        },
        include: { country: true },
        orderBy: { name: 'asc' },
        take: 200,
      });
      return cities.map(cityView);
    },

    async proposeCity(guideId: string, input: ProposeCityInput) {
      const country = await prisma.country.findUnique({ where: { code: input.countryCode } });
      if (!country) throw Errors.validation({ countryCode: ['Unknown country.'] });
      const slug = slugify(input.name);
      if (!slug) throw Errors.validation({ name: ['Use letters or digits.'] });

      const existing = async () => {
        const city = await prisma.city.findUnique({ where: { countryId_slug: { countryId: country.id, slug } } });
        // A merged duplicate points the Guide to the city it was merged into.
        return city ? Errors.cityExists(city.mergedIntoId ?? city.id) : null;
      };
      const duplicate = await existing();
      if (duplicate) throw duplicate;

      try {
        const city = await prisma.city.create({
          data: {
            countryId: country.id,
            name: input.name,
            slug,
            latitude: input.latitude,
            longitude: input.longitude,
            timezone: country.defaultTimezone,
            status: 'pending',
            proposedById: guideId,
          },
          include: { country: true },
        });
        return cityView(city);
      } catch (err) {
        // Proposed by someone else at the same moment.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw (await existing()) ?? err;
        throw err;
      }
    },

    async adminListCities(status: City['status']) {
      const cities = await prisma.city.findMany({
        where: { status },
        include: { country: true, proposedBy: { select: { id: true, firstName: true, lastName: true } }, _count: { select: { services: true } } },
        orderBy: { createdAt: 'asc' },
      });
      return cities.map((c) => ({ ...cityView(c), proposedBy: c.proposedBy, servicesCount: c._count.services, createdAt: c.createdAt }));
    },

    async approveCity(adminId: string, id: string, timezone?: string) {
      const city = await findCity(id);
      const zone = timezone ?? city.timezone;
      if (!zone) throw Errors.validation({ timezone: ['This country has no default time zone; enter one.'] });
      await decide(prisma, id, { status: 'approved', timezone: zone, reviewedById: adminId, reviewedAt: clock.now() });
      return cityView(await findCity(id));
    },

    /** Moves every Service of the pending city to the target, in one transaction (spec 0002, "Locations"). */
    async mergeCity(adminId: string, id: string, targetCityId: string) {
      if (id === targetCityId) throw Errors.invalidState('A city cannot be merged into itself.');
      await findCity(id);
      const target = await prisma.city.findUnique({ where: { id: targetCityId } });
      if (!target) throw Errors.notFound();
      if (target.status !== 'approved') throw Errors.invalidState('Merge only into an approved city.');
      await prisma.$transaction(async (tx) => {
        await decide(tx, id, { status: 'merged', mergedIntoId: targetCityId, reviewedById: adminId, reviewedAt: clock.now() });
        await tx.service.updateMany({ where: { cityId: id }, data: { cityId: targetCityId } });
      });
      return cityView(await findCity(id));
    },

    /** Services in a rejected city stay drafts; the Guide picks another city. */
    async rejectCity(adminId: string, id: string) {
      await findCity(id);
      await decide(prisma, id, { status: 'rejected', reviewedById: adminId, reviewedAt: clock.now() });
      return cityView(await findCity(id));
    },
  };
}

export type LocationsService = ReturnType<typeof createLocationsService>;
