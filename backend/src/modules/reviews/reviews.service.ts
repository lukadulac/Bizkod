import type { AppContext } from '../../app-context.js';
import { Prisma } from '../../generated/prisma/client.js';
import { addTime } from '../../lib/clock.js';
import { Errors } from '../../lib/errors.js';
import { createFilesService, imageView } from '../files/files.service.js';
import { USER_BLOCK_INCLUDE, userBlock } from '../profiles/profile-view.js';
import { canSee, type Viewer } from '../services/services.service.js';

const REVIEW_INCLUDE = {
  author: { include: USER_BLOCK_INCLUDE },
  service: { select: { id: true, title: true } },
  photos: { include: { file: true }, orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.ReviewInclude;
type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof REVIEW_INCLUDE }>;

export function reviewView(r: ReviewRow) {
  return {
    id: r.id,
    bookingId: r.bookingId,
    direction: r.direction,
    rating: r.rating,
    comment: r.comment,
    publishedAt: r.publishedAt,
    createdAt: r.createdAt,
    subjectId: r.subjectId,
    author: userBlock(r.author),
    service: r.service,
    // Review photos are served only once the review is published (ADR 0006).
    photos: r.publishedAt ? r.photos.map((p) => imageView(p.file)!) : [],
  };
}

export interface CreateReviewInput {
  rating: number;
  comment?: string;
  /** Tourist reviews only, at most 5 (spec 0002, "Files"). */
  photoFileIds?: string[];
}

export function createReviewsService(ctx: AppContext) {
  const { prisma, clock, config } = ctx;
  const files = createFilesService(ctx);

  /**
   * Publishes reviews exactly once each and adds their ratings to the subject's profile and, for a
   * Tourist's review, to the Service (spec 0002, "Blind publishing"). The conditional update makes
   * a concurrent second call a no-op.
   */
  async function publish(reviewIds: string[]): Promise<number> {
    let published = 0;
    for (const id of reviewIds) {
      published += await prisma.$transaction(async (tx) => {
        const now = clock.now();
        const { count } = await tx.review.updateMany({ where: { id, publishedAt: null }, data: { publishedAt: now } });
        if (count !== 1) return 0;
        const review = await tx.review.findUniqueOrThrow({ where: { id } });
        await tx.profile.upsert({
          where: { userId: review.subjectId },
          create: { userId: review.subjectId, ratingSum: review.rating, ratingCount: 1 },
          update: { ratingSum: { increment: review.rating }, ratingCount: { increment: 1 } },
        });
        if (review.direction === 'tourist_to_guide') {
          await tx.service.update({ where: { id: review.serviceId }, data: { ratingSum: { increment: review.rating }, ratingCount: { increment: 1 } } });
        }
        return 1;
      });
    }
    return published;
  }

  /** When both sides have written, both reviews go public at once. */
  async function publishIfBothWrote(bookingId: string) {
    const reviews = await prisma.review.findMany({ where: { bookingId } });
    if (reviews.length === 2) await publish(reviews.filter((r) => !r.publishedAt).map((r) => r.id));
  }

  /** Visibility table (spec 0002, "Who sees what"), for reviews about one user. */
  function visibleAbout(subjectId: string, viewer?: Viewer): Prisma.ReviewWhereInput {
    const seesGuideReviews = viewer && (viewer.role === 'guide' || viewer.role === 'admin' || viewer.id === subjectId);
    return {
      subjectId,
      OR: [
        { direction: 'tourist_to_guide', publishedAt: { not: null } },
        ...(seesGuideReviews ? [{ direction: 'guide_to_tourist' as const, publishedAt: { not: null } }] : []),
        ...(viewer ? [{ authorId: viewer.id }] : []),
      ],
    };
  }

  return {
    publish,

    /** A participant reviews the other side of a completed booking, once, within the window. */
    async create(bookingId: string, viewer: Viewer, input: CreateReviewInput) {
      const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
      if (!booking) throw Errors.notFound();
      const role = booking.touristId === viewer.id ? 'tourist' : booking.guideId === viewer.id ? 'guide' : null;
      if (!role) throw Errors.notFound();
      if (booking.status === 'no_show') throw Errors.invalidState('This booking was reported as a no-show; reviews are closed.');
      if (booking.status !== 'completed') throw Errors.invalidState('You can review once the meeting is completed.');
      if (clock.now() >= addTime(booking.slot.endsAt, { days: config.reviewWindowDays })) throw Errors.deadlinePassed('The review window has closed.');

      const direction = role === 'tourist' ? 'tourist_to_guide' : 'guide_to_tourist';
      const photoFileIds = input.photoFileIds ?? [];
      if (photoFileIds.length > 0 && role !== 'tourist') throw Errors.validation({ photoFileIds: ['Only Tourists can add photos to a review.'] });
      try {
        const review = await prisma.$transaction(async (tx) => {
          const created = await tx.review.create({
            data: {
              bookingId,
              serviceId: booking.serviceId,
              authorId: viewer.id,
              subjectId: role === 'tourist' ? booking.guideId : booking.touristId,
              direction,
              rating: input.rating,
              comment: input.comment ?? null,
              createdAt: clock.now(),
            },
          });
          await files.attachFiles(tx, { ownerId: viewer.id, fileIds: photoFileIds, purpose: 'review_photo' });
          await tx.reviewPhoto.createMany({ data: photoFileIds.map((fileId, sortOrder) => ({ reviewId: created.id, fileId, sortOrder })) });
          return created;
        });
        await publishIfBothWrote(bookingId);
        return reviewView(await prisma.review.findUniqueOrThrow({ where: { id: review.id }, include: REVIEW_INCLUDE }));
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw Errors.invalidState('You already reviewed this booking.');
        throw err;
      }
    },

    /** Job: publishes reviews whose window closed without the other side writing. Not for no-shows. */
    async publishDue(): Promise<number> {
      const cutoff = addTime(clock.now(), { days: -config.reviewWindowDays });
      const due = await prisma.review.findMany({
        where: { publishedAt: null, booking: { status: 'completed', slot: { endsAt: { lte: cutoff } } } },
        select: { id: true },
        take: 500,
      });
      return publish(due.map((r) => r.id));
    },

    async listAboutUser(userId: string, viewer: Viewer | undefined, page: { limit: number; offset: number }) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.deactivatedAt) throw Errors.notFound();
      const where = visibleAbout(userId, viewer);
      const [total, rows] = await Promise.all([
        prisma.review.count({ where }),
        prisma.review.findMany({ where, include: REVIEW_INCLUDE, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], take: page.limit, skip: page.offset }),
      ]);
      return { total, reviews: rows.map(reviewView) };
    },

    /** Tourists' reviews of a Service (published, plus the caller's own unpublished one). */
    async listForService(serviceId: string, viewer: Viewer | undefined, page: { limit: number; offset: number }) {
      const service = await prisma.service.findUnique({ where: { id: serviceId }, include: { guide: { select: { deactivatedAt: true } } } });
      if (!service || !canSee(service, viewer)) throw Errors.notFound();
      const where: Prisma.ReviewWhereInput = {
        serviceId,
        direction: 'tourist_to_guide',
        OR: [{ publishedAt: { not: null } }, ...(viewer ? [{ authorId: viewer.id }] : [])],
      };
      const [total, rows] = await Promise.all([
        prisma.review.count({ where }),
        prisma.review.findMany({ where, include: REVIEW_INCLUDE, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], take: page.limit, skip: page.offset }),
      ]);
      return { total, reviews: rows.map(reviewView) };
    },
  };
}
