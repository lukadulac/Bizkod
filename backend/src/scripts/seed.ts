import 'dotenv/config';
import { z } from 'zod';
import { loadConfig } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import { createPrismaClient } from '../lib/prisma.js';
import { hashPassword } from '../modules/auth/password.js';

// Idempotent seed: Admin from env variables (ADR 0003) + demo Tourist and Guide outside production.
const SeedEnv = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  ADMIN_PASSWORD: z.string().min(8),
});

const config = loadConfig();
const env = SeedEnv.parse(process.env);
const prisma = createPrismaClient(config.databaseUrl);

/**
 * Creates a User or refreshes their password. Never changes the Role of an existing account
 * (prevents whoever first registered ADMIN_EMAIL from becoming admin) and revokes old sessions.
 */
async function upsertUser(user: { email: string; password: string; role: Role; firstName: string; lastName: string }) {
  const passwordHash = await hashPassword(user.password);
  const existing = await prisma.user.findUnique({ where: { email: user.email } });

  if (!existing) {
    await prisma.user.create({
      data: { email: user.email, passwordHash, role: user.role, firstName: user.firstName, lastName: user.lastName },
    });
    console.info(`[seed] created ${user.role.padEnd(7)} ${user.email}`);
    return;
  }
  if (existing.role !== user.role) {
    throw new Error(
      `[seed] ${user.email} already exists with role "${existing.role}", expected "${user.role}". Refusing to change it.`,
    );
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: existing.id }, data: { passwordHash } }),
    prisma.refreshToken.deleteMany({ where: { userId: existing.id } }),
  ]);
  console.info(`[seed] updated ${user.role.padEnd(7)} ${user.email}`);
}

async function main() {
  await upsertUser({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, role: 'admin', firstName: 'Admin', lastName: 'BizKod' });

  if (config.nodeEnv !== 'production') {
    await upsertUser({ email: 'turista@demo.local', password: 'Demo12345!', role: 'tourist', firstName: 'Ana', lastName: 'Turistić' });
    await upsertUser({ email: 'domacin@demo.local', password: 'Demo12345!', role: 'guide', firstName: 'Marko', lastName: 'Domaćinović' });
  }
}

main()
  .catch((err) => {
    console.error('[seed] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
