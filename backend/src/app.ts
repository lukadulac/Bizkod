import cors from 'cors';
import express, { type Router } from 'express';
import helmet from 'helmet';
import type { Config } from './config/env.js';
import { createBackgroundTasks, type BackgroundTasks } from './lib/background.js';
import type { PrismaClient } from './lib/prisma.js';
import type { Mailer } from './mail/mailer.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';

export interface AppDeps {
  config: Config;
  prisma: PrismaClient;
  mailer: Mailer;
  background?: BackgroundTasks;
  /** Extra routes mounted before the 404 handler (used by tests). */
  extraRoutes?: Router;
}

/** Assembles the Express application without starting the server (used by the server and tests). */
export function createApp({ config, prisma, mailer, background = createBackgroundTasks(), extraRoutes }: AppDeps) {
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

  if (extraRoutes) app.use(extraRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
