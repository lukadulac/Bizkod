import type { AppContext } from '../../app-context.js';

/** Bookings the assistant reads about the user: the most recent ones. */
const MAX_BOOKINGS = 12;
const MAX_SAVED = 12;

const EARTH_KM = 6371;
function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** What the assistant knows about the signed-in user: facts for its instructions and ids for its tools. */
export interface AssistantUserContext {
  userId: string;
  /** Plain-text facts for the instructions. */
  summary: string;
  favoriteCategoryIds: string[];
  nearestCity: { id: string; name: string; country: string; distanceKm: number } | null;
}

/**
 * The user's own data the assistant may read (spec 0004): name, languages, home country, bio,
 * favorite categories, saved experiences, their bookings and the nearest City. Never email, phone,
 * cards or anyone else's private data.
 */
export async function loadUserContext(
  { prisma }: AppContext,
  userId: string,
  location?: { latitude: number; longitude: number },
): Promise<AssistantUserContext> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      profile: { include: { homeCountry: true } },
      favoriteCategories: { include: { category: true }, orderBy: { createdAt: 'asc' } },
      favorites: {
        where: { service: { status: 'active', guide: { deactivatedAt: null } } },
        include: { service: { include: { city: true } } },
        orderBy: { createdAt: 'desc' },
        take: MAX_SAVED,
      },
      bookingsAsTourist: {
        include: { service: { include: { city: true } }, slot: true, reviews: { where: { authorId: userId } } },
        orderBy: { createdAt: 'desc' },
        take: MAX_BOOKINGS,
      },
    },
  });

  let nearestCity: AssistantUserContext['nearestCity'] = null;
  if (location) {
    const cities = await prisma.city.findMany({ where: { status: 'approved' }, include: { country: true } });
    for (const c of cities) {
      const km = distanceKm(location, c);
      if (!nearestCity || km < nearestCity.distanceKm) nearestCity = { id: c.id, name: c.name, country: c.country.name, distanceKm: Math.round(km) };
    }
  }

  const p = user.profile;
  const favorites = user.favoriteCategories.filter((f) => f.category.isActive);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const lines = [
    `Name: ${user.firstName} (${user.role}).`,
    p?.languages.length ? `Speaks: ${p.languages.join(', ')}.` : null,
    p?.homeCountry ? `From: ${p.homeCountry.name}.` : null,
    p?.bio ? `About them: ${p.bio}` : null,
    nearestCity ? `Nearest city to them right now: ${nearestCity.name}, ${nearestCity.country} (cityId ${nearestCity.id}, about ${nearestCity.distanceKm} km away).` : null,
    favorites.length
      ? `Favorite categories (most important first): ${favorites.map((f) => `${f.category.name} (${f.categoryId})`).join(', ')}.`
      : 'Favorite categories: none yet.',
    user.favorites.length
      ? `Saved experiences: ${user.favorites.map((f) => `"${f.service.title}" in ${f.service.city.name} (${f.serviceId})`).join('; ')}.`
      : 'Saved experiences: none.',
    user.bookingsAsTourist.length
      ? `Their bookings, newest first: ${user.bookingsAsTourist
          .map((b) => {
            const review = b.reviews[0];
            return `"${b.service.title}" in ${b.service.city.name} on ${day(b.slot.startsAt)}, ${b.guestsCount} guest(s), ${b.status}${review ? `, they rated it ${review.rating}/5` : ''} (${b.serviceId})`;
          })
          .join('; ')}.`
      : 'Bookings: none yet.',
  ];
  return {
    userId,
    summary: lines.filter(Boolean).join('\n'),
    favoriteCategoryIds: favorites.map((f) => f.categoryId),
    nearestCity,
  };
}
