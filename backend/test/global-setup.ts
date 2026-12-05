import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import { assertTestDatabase } from './test-db-guard.js';

// Primeni migracije na test bazu pre celog suite-a.
export default function setup() {
  const env = config({ path: '.env.test', override: true, quiet: true }).parsed ?? {};
  assertTestDatabase(env.DATABASE_URL ?? process.env.DATABASE_URL, env.NODE_ENV ?? process.env.NODE_ENV);
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, ...env },
  });
}
