import type { Config } from '../../config/env.js';
import type { User } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { BackgroundTasks } from '../../lib/background.js';
import { AppError, Errors } from '../../lib/errors.js';
import type { PrismaClient } from '../../lib/prisma.js';
import type { Mailer } from '../../mail/mailer.js';
import type { LoginInput, RegisterInput, ResetPasswordInput } from './auth.schemas.js';
import { burnPasswordVerification, hashPassword, verifyPassword } from './password.js';
import { generateOpaqueToken, hashToken, signAccessToken } from './tokens.js';

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: User['role'];
  createdAt: Date;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthServiceDeps {
  prisma: PrismaClient;
  mailer: Mailer;
  config: Config;
  background: BackgroundTasks;
}

const DAY_MS = 24 * 60 * 60_000;
/**
 * Ponovna upotreba upravo rotiranog tokena u ovom prozoru tretira se kao mrežni retry
 * (izgubljen odgovor, dva taba), ne kao krađa: 401 bez gašenja ostalih sesija.
 */
const REFRESH_REUSE_GRACE_MS = 30_000;

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
const invalidRefreshToken = () => new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.');
const invalidResetToken = () => new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'Reset token is invalid or expired.');

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function createAuthService({ prisma, mailer, config, background }: AuthServiceDeps) {
  async function issueTokens(
    user: Pick<User, 'id' | 'role'>,
    tx: Prisma.TransactionClient = prisma,
  ): Promise<TokenPair> {
    const refreshToken = generateOpaqueToken();
    await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + config.refreshTokenTtlDays * DAY_MS),
      },
    });
    return { accessToken: signAccessToken(user, config), refreshToken };
  }

  /**
   * Gasi sve sesije brisanjem redova. `revokedAt` postavlja SAMO rotacija, jer je jedino
   * tamo ponovna upotreba znak krađe; obrisan token je jednostavno nepoznat (401).
   */
  async function revokeAllSessions(userId: string, tx: Prisma.TransactionClient = prisma) {
    await tx.refreshToken.deleteMany({ where: { userId } });
  }

  return {
    async register(input: RegisterInput): Promise<PublicUser> {
      const passwordHash = await hashPassword(input.password);
      try {
        const user = await prisma.user.create({
          data: {
            email: input.email,
            passwordHash,
            role: input.role,
            firstName: input.firstName,
            lastName: input.lastName,
          },
        });
        return toPublicUser(user);
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
        }
        throw err;
      }
    },

    async login(input: LoginInput): Promise<TokenPair & { user: PublicUser }> {
      const user = await prisma.user.findUnique({ where: { email: input.email } });
      if (!user) {
        await burnPasswordVerification(input.password);
        throw invalidCredentials();
      }
      if (!(await verifyPassword(user.passwordHash, input.password))) {
        throw invalidCredentials();
      }
      // Usput čistimo istekle sesije ovog Korisnika (da tabela ne raste bez granice).
      await prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
      const tokens = await issueTokens(user);
      return { ...tokens, user: toPublicUser(user) };
    },

    /** Rotacija: stari refresh token se opoziva, izdaje se novi par (ADR 0002). */
    async refresh(refreshToken: string): Promise<TokenPair> {
      const record = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(refreshToken) },
        include: { user: { select: { id: true, role: true } } },
      });
      if (!record) throw invalidRefreshToken();
      // Istekao token je samo istekao — čak i ako je nekad rotiran, nije signal krađe.
      if (record.expiresAt.getTime() <= Date.now()) throw invalidRefreshToken();

      if (record.revokedAt) {
        // Ponovna upotreba već rotiranog tokena posle grace perioda = verovatna krađa.
        if (Date.now() - record.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
          await revokeAllSessions(record.userId);
        }
        throw invalidRefreshToken();
      }

      // Opoziv starog i upis novog su atomični; uslovni update rešava trku dva paralelna
      // /refresh-a (gubitnik dobija 401, bez gašenja sesija).
      return prisma.$transaction(async (tx) => {
        const { count } = await tx.refreshToken.updateMany({
          where: { id: record.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (count !== 1) throw invalidRefreshToken();
        return issueTokens(record.user, tx);
      });
    },

    /**
     * Idempotentno: nepoznat token nije greška. Briše (ne opoziva) red, da kasniji pokušaj
     * sa odjavljenim tokenom ne bi bio protumačen kao krađa i ugasio ostale uređaje.
     */
    async logout(refreshToken: string): Promise<void> {
      await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
    },

    async getCurrentUser(userId: string): Promise<PublicUser> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw Errors.unauthorized();
      return toPublicUser(user);
    },

    /**
     * Ne otkriva da li email postoji: odgovor je odmah isti za sve emailove, a posao
     * (token + email) radi se u pozadini, pa ni vreme ni greška mailera ne cure u odgovor.
     */
    async requestPasswordReset(email: string): Promise<void> {
      background.run('password-reset-email', async () => {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return;

        const token = generateOpaqueToken();
        const now = new Date();
        await prisma.$transaction([
          // Novi zahtev poništava ranije neiskorišćene linkove.
          prisma.passwordResetToken.updateMany({
            where: { userId: user.id, usedAt: null },
            data: { usedAt: now },
          }),
          prisma.passwordResetToken.create({
            data: {
              userId: user.id,
              tokenHash: hashToken(token),
              expiresAt: new Date(now.getTime() + config.passwordResetTtlMinutes * 60_000),
            },
          }),
        ]);

        // Spajanje putanja čuva eventualnu pod-putanju u APP_URL (npr. https://x.com/app).
        const resetUrl = new URL(`${config.appUrl.replace(/\/+$/, '')}/reset-password`);
        resetUrl.searchParams.set('token', token);
        await mailer.sendPasswordReset({ to: user.email, resetUrl: resetUrl.toString() });
      });
    },

    /** Postavlja novu lozinku, troši token i odjavljuje sve sesije. */
    async resetPassword({ token, newPassword }: ResetPasswordInput): Promise<void> {
      const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
      if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) throw invalidResetToken();

      const passwordHash = await hashPassword(newPassword);
      await prisma.$transaction(async (tx) => {
        const { count } = await tx.passwordResetToken.updateMany({
          where: { id: record.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        if (count !== 1) throw invalidResetToken();
        await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
        await revokeAllSessions(record.userId, tx);
      });
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
