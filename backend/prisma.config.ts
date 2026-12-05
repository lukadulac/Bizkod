import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Šema i migracije žive u /database (ADR 0001); CLI se pokreće odavde.
export default defineConfig({
  schema: '../database/prisma/schema.prisma',
  migrations: {
    path: '../database/prisma/migrations',
    seed: 'tsx src/scripts/seed.ts',
  },
  // Ne koristimo `env()` iz prisma/config: ono baca grešku već pri učitavanju configa, pa bi
  // `prisma generate` (postinstall, build) pao u CI/Docker-u bez baze. Migrate/seed bez URL-a
  // i dalje padaju sa jasnom porukom.
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
