import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

// Šema i migracije žive u /database (ADR 0001); CLI se pokreće odavde.
export default defineConfig({
  schema: '../database/prisma/schema.prisma',
  migrations: {
    path: '../database/prisma/migrations',
    seed: 'tsx src/scripts/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
