import type { Router } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig, type Config } from '../src/config/env.js';
import { createBackgroundTasks } from '../src/lib/background.js';
import { createPrismaClient } from '../src/lib/prisma.js';
import { InMemoryMailer, type Mailer } from '../src/mail/mailer.js';
import { assertTestDatabase } from './test-db-guard.js';

const baseConfig = loadConfig();
assertTestDatabase(baseConfig.databaseUrl);

export const prisma = createPrismaClient(baseConfig.databaseUrl);

interface TestAppOptions {
  config?: Partial<Config>;
  mailer?: Mailer;
  extraRoutes?: Router;
}

export function buildTestApp({ config: overrides = {}, mailer: customMailer, extraRoutes }: TestAppOptions = {}) {
  const config = { ...baseConfig, ...overrides };
  const mailer = new InMemoryMailer();
  const background = createBackgroundTasks();
  const app = createApp({ config, prisma, mailer: customMailer ?? mailer, background, extraRoutes });
  return { app, mailer, background, config, api: () => request(app) };
}

export async function resetDb() {
  assertTestDatabase(baseConfig.databaseUrl);
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "password_reset_tokens", "refresh_tokens", "users" RESTART IDENTITY CASCADE',
  );
}

export const validTourist = {
  email: 'ana@example.com',
  password: 'sigurna-lozinka-1',
  firstName: 'Ana',
  lastName: 'Anić',
  role: 'tourist',
} as const;

export const validGuide = {
  email: 'marko@example.com',
  password: 'sigurna-lozinka-2',
  firstName: 'Marko',
  lastName: 'Marković',
  role: 'guide',
} as const;
