import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import { createPrismaClient } from '../src/lib/prisma.js';
import { seedReferenceData } from '../src/scripts/seed-reference.js';
import { assertTestDatabase } from './test-db-guard.js';

// Once before the whole suite: apply migrations to the test database and load the reference data
// (countries, cities, categories, plan) with the same code as the dev seed. resetDb keeps it.
export default async function setup() {
  const env = config({ path: '.env.test', override: true, quiet: true }).parsed ?? {};
  const databaseUrl = env.DATABASE_URL ?? process.env.DATABASE_URL;
  assertTestDatabase(databaseUrl, env.NODE_ENV ?? process.env.NODE_ENV);
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, ...env },
  });

  const prisma = createPrismaClient(databaseUrl!);
  try {
    await seedReferenceData(prisma, { log: false });
  } finally {
    await prisma.$disconnect();
  }
}
