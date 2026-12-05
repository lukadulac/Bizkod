import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';

// Scope: categories (theme and audience tags). Rules: docs/specs/0002-marketplace.md. Ticket 03.
export const categoriesModule: FeatureModule = {
  name: 'categories',
  router: (ctx: AppContext) => {
    const router = Router();
    router.get('/categories', async (_req, res) => {
      const categories = await ctx.prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, slug: true, name: true, kind: true, icon: true, color: true },
      });
      res.json({ categories });
    });
    return router;
  },
};
