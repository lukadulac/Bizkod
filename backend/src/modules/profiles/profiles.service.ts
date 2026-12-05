import type { AppContext } from '../../app-context.js';
import type { File } from '../../generated/prisma/client.js';
import { Errors } from '../../lib/errors.js';
import { createFilesService, imageView } from '../files/files.service.js';
import { SERVICE_CARD_INCLUDE, serviceCard } from '../services/service-view.js';
import { missingContact, ratingView } from './profile-view.js';
import type { UpdateProfileInput } from './profiles.schemas.js';

export function createProfilesService(ctx: AppContext) {
  const { prisma } = ctx;
  const files = createFilesService(ctx);

  async function ownView(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: { include: { avatar: true, homeCountry: true } } },
    });
    if (!user || user.deactivatedAt) throw Errors.notFound();
    const p = user.profile;
    return {
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      bio: p?.bio ?? null,
      languages: p?.languages ?? [],
      homeCountry: p?.homeCountry ? { id: p.homeCountry.id, code: p.homeCountry.code, name: p.homeCountry.name } : null,
      avatar: imageView(p?.avatar),
      // Private contact fields: only ever returned to their owner here (and in a paid booking).
      phone: p?.phone ?? null,
      hasWhatsapp: p?.hasWhatsapp ?? false,
      hasViber: p?.hasViber ?? false,
      contactHours: p?.contactHours ?? null,
      rating: ratingView(p?.ratingSum ?? 0, p?.ratingCount ?? 0),
      ...(user.role === 'guide' && { contactComplete: missingContact(p).length === 0, missingContact: missingContact(p) }),
    };
  }

  return {
    getOwn: ownView,

    /** Creates the profile on first edit. A new avatar is attached; the old one is deleted. */
    async updateOwn(userId: string, input: UpdateProfileInput) {
      if (input.homeCountryId && !(await prisma.country.findUnique({ where: { id: input.homeCountryId } }))) {
        throw Errors.validation({ homeCountryId: ['Unknown country.'] });
      }
      const { avatarFileId, ...fields } = input;
      const removed: File[] = await prisma.$transaction(async (tx) => {
        const current = await tx.profile.findUnique({ where: { userId } });
        await tx.profile.upsert({ where: { userId }, create: { userId, ...fields }, update: fields });
        if (avatarFileId === undefined || avatarFileId === current?.avatarFileId) return [];

        if (avatarFileId) await files.attachFiles(tx, { ownerId: userId, fileIds: [avatarFileId], purpose: 'avatar' });
        await tx.profile.update({ where: { userId }, data: { avatarFileId } });
        return current?.avatarFileId ? files.deleteRows(tx, [current.avatarFileId]) : [];
      });
      await files.removeStored(removed);
      return ownView(userId);
    },

    /** Public profile: never phone, messenger flags or contact hours. Deactivated users and admins are 404. */
    async getPublic(userId: string) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          profile: { include: { avatar: true, homeCountry: true } },
          services: { where: { status: 'active' }, include: SERVICE_CARD_INCLUDE, orderBy: { publishedAt: 'desc' } },
        },
      });
      if (!user || user.deactivatedAt || user.role === 'admin') throw Errors.notFound();
      const p = user.profile;
      return {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        avatar: imageView(p?.avatar),
        bio: p?.bio ?? null,
        languages: p?.languages ?? [],
        homeCountry: p?.homeCountry ? { id: p.homeCountry.id, code: p.homeCountry.code, name: p.homeCountry.name } : null,
        rating: ratingView(p?.ratingSum ?? 0, p?.ratingCount ?? 0),
        memberSince: user.createdAt,
        ...(user.role === 'guide' && { services: user.services.map(serviceCard) }),
      };
    },
  };
}
