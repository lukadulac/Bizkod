import type { Category, File, Prisma, Service, ServicePhoto } from '../../generated/prisma/client.js';
import { imageView } from '../files/files.service.js';
import { ratingView } from '../profiles/profile-view.js';

/** Include for `serviceCard`. */
export const SERVICE_CARD_INCLUDE = {
  photos: { include: { file: true }, orderBy: { sortOrder: 'asc' } },
  categories: { include: { category: true } },
} satisfies Prisma.ServiceInclude;

export type ServiceWithCard = Service & {
  photos: (ServicePhoto & { file: File })[];
  categories: { category: Category }[];
};

export function categoryView(c: Category) {
  return { id: c.id, slug: c.slug, name: c.name, kind: c.kind, icon: c.icon, color: c.color };
}

/** A Service in lists (search, profile, favorites). */
export function serviceCard(service: ServiceWithCard) {
  return {
    id: service.id,
    title: service.title,
    priceAmount: service.priceAmount,
    currency: service.currency,
    durationMinutes: service.durationMinutes,
    maxGuests: service.maxGuests,
    latitude: service.latitude,
    longitude: service.longitude,
    cityId: service.cityId,
    status: service.status,
    coverPhoto: imageView(service.photos[0]?.file),
    categories: service.categories.map((c) => categoryView(c.category)),
    rating: ratingView(service.ratingSum, service.ratingCount),
  };
}
