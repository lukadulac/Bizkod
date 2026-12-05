import type { AppContext } from '../../app-context.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { Errors } from '../../lib/errors.js';
import { createBookingsService } from '../bookings/bookings.service.js';
import { canSee, type Viewer } from '../services/services.service.js';
import type { CreateReportInput } from './reports.schemas.js';

const ADMIN_INCLUDE = {
  reporter: { select: { id: true, firstName: true, lastName: true, role: true } },
  resolvedBy: { select: { id: true, firstName: true, lastName: true } },
  targetUser: { select: { id: true, firstName: true, lastName: true, role: true, deactivatedAt: true } },
  targetService: { select: { id: true, title: true, status: true, guideId: true } },
  targetReview: { select: { id: true, rating: true, comment: true, direction: true, authorId: true, subjectId: true, publishedAt: true } },
  targetBooking: { select: { id: true, status: true, touristId: true, guideId: true, serviceId: true, totalAmount: true, noShowAt: true } },
} satisfies Prisma.ReportInclude;

export function createReportsService(ctx: AppContext) {
  const { prisma, clock } = ctx;
  const bookings = createBookingsService(ctx);

  /** A target the reporter can't see is 404, like everywhere else. */
  async function assertVisibleTarget(viewer: Viewer, input: CreateReportInput) {
    if (input.targetUserId) {
      if (input.targetUserId === viewer.id) throw Errors.validation({ targetUserId: ['You cannot report yourself.'] });
      const user = await prisma.user.findUnique({ where: { id: input.targetUserId } });
      if (!user || user.deactivatedAt) throw Errors.notFound();
    }
    if (input.targetServiceId) {
      const service = await prisma.service.findUnique({ where: { id: input.targetServiceId }, include: { guide: { select: { deactivatedAt: true } } } });
      const booked = service && (await prisma.booking.count({ where: { serviceId: service.id, touristId: viewer.id } })) > 0;
      if (!service || (!canSee(service, viewer) && !booked)) throw Errors.notFound();
    }
    if (input.targetReviewId) {
      const r = await prisma.review.findUnique({ where: { id: input.targetReviewId } });
      const visible =
        r &&
        r.publishedAt &&
        (r.direction === 'tourist_to_guide' || viewer.role === 'guide' || viewer.role === 'admin' || viewer.id === r.subjectId);
      if (!visible) throw Errors.notFound();
    }
    if (input.targetBookingId) {
      const b = await prisma.booking.findUnique({ where: { id: input.targetBookingId } });
      if (!b || (b.touristId !== viewer.id && b.guideId !== viewer.id)) throw Errors.notFound();
    }
  }

  async function close(id: string, adminId: string, status: 'resolved' | 'dismissed', adminNote: string) {
    const { count } = await prisma.report.updateMany({
      where: { id, status: 'open' },
      data: { status, adminNote, resolvedById: adminId, resolvedAt: clock.now() },
    });
    if (count !== 1) throw Errors.invalidState('This report is already handled.');
  }

  async function get(id: string) {
    const report = await prisma.report.findUnique({ where: { id }, include: ADMIN_INCLUDE });
    if (!report) throw Errors.notFound();
    return report;
  }

  return {
    async create(viewer: Viewer, input: CreateReportInput) {
      await assertVisibleTarget(viewer, input);
      const report = await prisma.report.create({
        data: {
          reporterId: viewer.id,
          reason: input.reason,
          details: input.details ?? null,
          targetUserId: input.targetUserId ?? null,
          targetServiceId: input.targetServiceId ?? null,
          targetReviewId: input.targetReviewId ?? null,
          targetBookingId: input.targetBookingId ?? null,
          createdAt: clock.now(),
        },
      });
      return { id: report.id, reason: report.reason, status: report.status, createdAt: report.createdAt };
    },

    async adminList(status: 'open' | 'resolved' | 'dismissed') {
      return prisma.report.findMany({ where: { status }, include: ADMIN_INCLUDE, orderBy: { createdAt: 'asc' }, take: 200 });
    },

    /**
     * Resolve. For a no-show the booking stays `no_show`; with `refund` the Tourist gets their money
     * back (a still-live booking is canceled by the Admin first).
     */
    async resolve(id: string, adminId: string, { adminNote, refund }: { adminNote: string; refund: boolean }) {
      const report = await get(id);
      if (report.status !== 'open') throw Errors.invalidState('This report is already handled.');
      if (refund && !report.targetBookingId) throw Errors.validation({ refund: ['Only a booking report can refund.'] });
      await close(id, adminId, 'resolved', adminNote);
      if (refund && report.targetBooking) {
        const live = ['pending', 'payment_failed', 'paid'].includes(report.targetBooking.status);
        if (live) await bookings.cancelAsAdmin(report.targetBooking.id, { refund: true, reason: adminNote });
        else await bookings.refundBooking(report.targetBooking.id, 'admin', adminNote);
      }
      return get(id);
    },

    /** Dismiss. A dismissed no-show puts the booking back to `completed`; the review window is unchanged. */
    async dismiss(id: string, adminId: string, adminNote: string) {
      const report = await get(id);
      await close(id, adminId, 'dismissed', adminNote);
      if (report.reason === 'no_show' && report.targetBookingId) {
        await prisma.booking.updateMany({ where: { id: report.targetBookingId, status: 'no_show' }, data: { status: 'completed', noShowAt: null } });
      }
      return get(id);
    },
  };
}
