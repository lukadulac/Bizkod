import type { Router } from 'express';
import type { Config } from './config/env.js';
import { createBackgroundTasks, type BackgroundTasks } from './lib/background.js';
import { systemClock, type Clock } from './lib/clock.js';
import type { PrismaClient } from './lib/prisma.js';
import type { Mailer } from './mail/mailer.js';
import { createPaymentProvider, type PaymentProvider } from './providers/payment.js';
import { createStorage, type StorageProvider } from './providers/storage.js';

/**
 * Everything a module needs, built once per app. Services are stateless functions over the
 * context, so a module can call another module's service with the same context and the wiring
 * never changes when a dependency is added (spec 0003, "Module shape and wiring").
 */
export interface AppContext {
  prisma: PrismaClient;
  config: Config;
  clock: Clock;
  paymentProvider: PaymentProvider;
  storage: StorageProvider;
  mailer: Mailer;
  background: BackgroundTasks;
}

/** A job returns how many rows it changed. Jobs must be idempotent (spec 0002, "Jobs"). */
export type Job = (ctx: AppContext) => Promise<number>;

/** The shape every marketplace module exports. */
export interface FeatureModule {
  name: string;
  /** Mounted under /api. Paths inside are full paths, e.g. "/services/:id" or "/admin/cities". */
  router?: (ctx: AppContext) => Router;
}

export interface AppContextDeps {
  config: Config;
  prisma: PrismaClient;
  mailer: Mailer;
  background?: BackgroundTasks;
  clock?: Clock;
  paymentProvider?: PaymentProvider;
  storage?: StorageProvider;
}

/** Fills in the production defaults for anything not given (tests pass fakes). */
export function createAppContext(deps: AppContextDeps): AppContext {
  const clock = deps.clock ?? systemClock;
  return {
    config: deps.config,
    prisma: deps.prisma,
    mailer: deps.mailer,
    background: deps.background ?? createBackgroundTasks(),
    clock,
    paymentProvider: deps.paymentProvider ?? createPaymentProvider(deps.config.paymentProvider, () => clock.now()),
    storage: deps.storage ?? createStorage(deps.config),
  };
}
