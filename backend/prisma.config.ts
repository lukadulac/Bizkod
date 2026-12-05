import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// The schema and migrations live in /database (ADR 0001); the CLI is run from here.
export default defineConfig({
  schema: '../database/prisma/schema.prisma',
  migrations: {
    path: '../database/prisma/migrations',
    seed: 'tsx src/scripts/seed.ts',
  },
  // We don't use `env()` from prisma/config: it throws at config load time, so
  // `prisma generate` (postinstall, build) would fail in CI/Docker without a database. Migrate/seed without a URL
  // still fail with a clear message.
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
