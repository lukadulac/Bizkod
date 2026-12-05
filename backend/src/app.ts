import cors from 'cors';
import express, { type Router } from 'express';
import helmet from 'helmet';
import type { AppContext } from './app-context.js';
import { createJobsRouter } from './jobs/jobs.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { FEATURE_MODULES } from './modules/index.js';

export interface AppOptions {
  /** Extra routes mounted before the 404 handler (used by tests). */
  extraRoutes?: Router;
}

/** Assembles the Express application without starting the server (used by the server and tests). */
export function createApp(ctx: AppContext, { extraRoutes }: AppOptions = {}) {
  const { config, prisma, mailer, background } = ctx;
  const app = express();
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const authService = createAuthService({ prisma, mailer, config, background });
  app.use('/api/auth', createAuthRouter(createAuthController(authService), config));

  for (const module of FEATURE_MODULES) {
    if (module.router) app.use('/api', module.router(ctx));
  }
  app.use('/api', createJobsRouter(ctx));

  if (extraRoutes) app.use(extraRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
