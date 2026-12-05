import type { File, Prisma, Profile, User } from '../../generated/prisma/client.js';
import { imageView } from '../files/files.service.js';

/** Exact average of published ratings (spec 0002); null until the first one. */
export function ratingView(sum: number, count: number) {
  return { average: count > 0 ? Math.round((sum / count) * 100) / 100 : null, count };
}

/** Include for `userBlock`. */
export const USER_BLOCK_INCLUDE = { profile: { include: { avatar: true } } } satisfies Prisma.UserInclude;
export type UserWithProfile = User & { profile: (Profile & { avatar: File | null }) | null };

/**
 * The public face of a User on cards and pages (Service card Guide block, booking counterpart).
 * Never contains contact fields.
 */
export function userBlock(user: UserWithProfile) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    avatar: imageView(user.profile?.avatar),
    languages: user.profile?.languages ?? [],
    rating: ratingView(user.profile?.ratingSum ?? 0, user.profile?.ratingCount ?? 0),
  };
}

/** A Guide's contact is complete with a phone and WhatsApp or Viber (spec 0002, "Profiles"). */
export function missingContact(profile: Pick<Profile, 'phone' | 'hasWhatsapp' | 'hasViber'> | null): string[] {
  const missing: string[] = [];
  if (!profile?.phone) missing.push('phone');
  if (!profile?.hasWhatsapp && !profile?.hasViber) missing.push('whatsappOrViber');
  return missing;
}
