import type { AppContext } from '../../app-context.js';
import type { Prisma, Role } from '../../generated/prisma/client.js';
import { Errors } from '../../lib/errors.js';
import { createFilesService, imageView } from '../files/files.service.js';
import { cityView } from '../locations/locations.service.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';
import type { CreateServiceInput, UpdateServiceInput } from './services.schemas.js';
import { SERVICE_CARD_INCLUDE, serviceCard, type ServiceWithCard } from './service-view.js';

export interface Viewer {
  id: string;
  role: Role;
}

const DETAIL_INCLUDE = {
  ...SERVICE_CARD_INCLUDE,
  city: { include: { country: true } },
  guide: { include: USER_BLOCK_INCLUDE },
  subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.ServiceInclude;

type ServiceDetailRow = Prisma.ServiceGetPayload<{ include: typeof DETAIL_INCLUDE }>;

export function serviceDetail(service: ServiceDetailRow, { withSubscription }: { withSubscription: boolean }) {
  const subscription = service.subscriptions[0];
  return {
    ...serviceCard(service as ServiceWithCard),
    description: service.description,
    meetingPoint: service.meetingPoint,
    city: cityView(service.city),
    photos: service.photos.map((p) => imageView(p.file)!),
    guide: userBlock(service.guide),
    publishedAt: service.publishedAt,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
    // Owner and Admin only (spec 0002: "The owner's Service view includes the subscription status").
    ...(withSubscription && {
      subscription: subscription
        ? {
            id: subscription.id,
            status: subscription.status,
            currentPeriodStart: subscription.currentPeriodStart,
            currentPeriodEnd: subscription.currentPeriodEnd,
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
            nextChargeAt: subscription.nextChargeAt,
            paymentMethodId: subscription.paymentMethodId,
            priceAmount: subscription.priceAmount,
            currency: subscription.currency,
          }
        : null,
    }),
  };
}

/** Public sees only active Services of active Guides; the owner and Admins see every status. */
export function canSee(service: { status: string; guideId: string; guide: { deactivatedAt: Date | null } }, viewer?: Viewer) {
  if (viewer?.role === 'admin' || viewer?.id === service.guideId) return true;
  return service.status === 'active' && !service.guide.deactivatedAt;
}

export function createServicesService(ctx: AppContext) {
  const { prisma } = ctx;
  const files = createFilesService(ctx);

  async function loadDetail(id: string) {
    return prisma.service.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  }

  /** The Guide's own Service, or 404. */
  async function own(guideId: string, id: string) {
    const service = await prisma.service.findUnique({ where: { id }, include: { photos: true } });
    if (!service || service.guideId !== guideId) throw Errors.notFound();
    return service;
  }

  /** Approved cities, or a pending city the Guide proposed. Rejected and merged cities are refused. */
  async function assertUsableCity(guideId: string, cityId: string) {
    const city = await prisma.city.findUnique({ where: { id: cityId } });
    if (!city || (city.status === 'pending' && city.proposedById !== guideId)) throw Errors.validation({ cityId: ['Unknown city.'] });
    if (city.status === 'rejected' || city.status === 'merged') {
      throw Errors.invalidState('This city was rejected or merged; pick another one.', { cityId: city.mergedIntoId ?? undefined });
    }
  }

  async function assertCategories(categoryIds: string[]) {
    const categories = await prisma.category.findMany({ where: { id: { in: categoryIds }, isActive: true } });
    if (categories.length !== categoryIds.length) throw Errors.validation({ categoryIds: ['Unknown category.'] });
    if (!categories.some((c) => c.kind === 'theme')) throw Errors.validation({ categoryIds: ['Pick at least one theme category.'] });
  }

  async function detailFor(id: string) {
    const service = await loadDetail(id);
    if (!service) throw Errors.notFound();
    return serviceDetail(service, { withSubscription: true });
  }

  return {
    own,

    async create(guideId: string, input: CreateServiceInput) {
      await assertUsableCity(guideId, input.cityId);
      await assertCategories(input.categoryIds);
      const { categoryIds, photoFileIds, ...fields } = input;
      const service = await prisma.$transaction(async (tx) => {
        await files.attachFiles(tx, { ownerId: guideId, fileIds: photoFileIds, purpose: 'service_photo' });
        return tx.service.create({
          data: {
            ...fields,
            guideId,
            status: 'draft',
            categories: { create: categoryIds.map((categoryId) => ({ categoryId })) },
            photos: { create: photoFileIds.map((fileId, sortOrder) => ({ fileId, sortOrder })) },
          },
        });
      });
      return detailFor(service.id);
    },

    /** Edits in any status; the city only while a draft. A photo left out of `photoFileIds` is deleted. */
    async update(guideId: string, id: string, input: UpdateServiceInput) {
      const service = await own(guideId, id);
      if (input.cityId && input.cityId !== service.cityId) {
        if (service.status !== 'draft') throw Errors.invalidState('The city can be changed only while the Service is a draft.');
        await assertUsableCity(guideId, input.cityId);
      }
      if (input.categoryIds) await assertCategories(input.categoryIds);
      if (input.photoFileIds?.length === 0 && service.status !== 'draft') {
        throw Errors.validation({ photoFileIds: ['A published Service needs at least one photo.'] });
      }

      const { categoryIds, photoFileIds, ...fields } = input;
      const removed = await prisma.$transaction(async (tx) => {
        await tx.service.update({ where: { id }, data: fields });
        if (categoryIds) {
          await tx.serviceCategory.deleteMany({ where: { serviceId: id } });
          await tx.serviceCategory.createMany({ data: categoryIds.map((categoryId) => ({ serviceId: id, categoryId })) });
        }
        if (!photoFileIds) return [];
        const current = service.photos.map((p) => p.fileId);
        const added = photoFileIds.filter((f) => !current.includes(f));
        const dropped = current.filter((f) => !photoFileIds.includes(f));
        await files.attachFiles(tx, { ownerId: guideId, fileIds: added, purpose: 'service_photo' });
        await tx.servicePhoto.deleteMany({ where: { serviceId: id, fileId: { in: dropped } } });
        for (const [sortOrder, fileId] of photoFileIds.entries()) {
          await tx.servicePhoto.upsert({
            where: { serviceId_fileId: { serviceId: id, fileId } },
            create: { serviceId: id, fileId, sortOrder },
            update: { sortOrder },
          });
        }
        return files.deleteRows(tx, dropped);
      });
      await files.removeStored(removed);
      return detailFor(id);
    },

    async listMine(guideId: string) {
      const services = await prisma.service.findMany({ where: { guideId }, include: DETAIL_INCLUDE, orderBy: { createdAt: 'desc' } });
      return services.map((s) => serviceDetail(s, { withSubscription: true }));
    },

    /** Non-active Services are 404 to everyone except the owner and Admins. */
    async get(id: string, viewer?: Viewer) {
      const service = await loadDetail(id);
      if (!service || !canSee(service, viewer)) throw Errors.notFound();
      const privileged = viewer?.role === 'admin' || viewer?.id === service.guideId;
      return serviceDetail(service, { withSubscription: privileged });
    },
  };
}

export type ServicesService = ReturnType<typeof createServicesService>;
