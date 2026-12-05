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
 * Reuse of a just-rotated token within this window is treated as a network retry
 * (lost response, two tabs), not as theft: 401 without revoking the other sessions.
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
   * Revokes all sessions by deleting rows. `revokedAt` is set ONLY by rotation, because that is the only
   * place where reuse signals theft; a deleted token is simply unknown (401).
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
            ...(input.phone && { profile: { create: { phone: input.phone } } }),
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
      // Checked after the password, with the same error, so the response doesn't reveal
      // whether an account exists or was deactivated.
      if (user.deactivatedAt) throw invalidCredentials();
      // Along the way, clean up this User's expired sessions (so the table does not grow unbounded).
      await prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
      const tokens = await issueTokens(user);
      return { ...tokens, user: toPublicUser(user) };
    },

    /** Rotation: the old refresh token is revoked, a new pair is issued (ADR 0002). */
    async refresh(refreshToken: string): Promise<TokenPair> {
      const record = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(refreshToken) },
        include: { user: { select: { id: true, role: true, deactivatedAt: true } } },
      });
      if (!record) throw invalidRefreshToken();
      if (record.user.deactivatedAt) {
        await revokeAllSessions(record.userId);
        throw invalidRefreshToken();
      }
      // An expired token is merely expired — even if it was once rotated, it is not a theft signal.
      if (record.expiresAt.getTime() <= Date.now()) throw invalidRefreshToken();

      if (record.revokedAt) {
        // Reuse of an already rotated token after the grace period = probable theft.
        if (Date.now() - record.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
          await revokeAllSessions(record.userId);
        }
        throw invalidRefreshToken();
      }

      // Revoking the old one and writing the new one are atomic; the conditional update resolves the race of two parallel
      // /refresh calls (the loser gets 401, without revoking sessions).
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
     * Idempotent: an unknown token is not an error. Deletes (does not revoke) the row, so that a later attempt
     * with a logged-out token is not interpreted as theft and does not shut down the other devices.
     */
    async logout(refreshToken: string): Promise<void> {
      await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
    },

    async getCurrentUser(userId: string): Promise<PublicUser> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.deactivatedAt) throw Errors.unauthorized();
      return toPublicUser(user);
    },

    /**
     * Does not reveal whether the email exists: the response is immediately the same for all emails, and the work
     * (token + email) is done in the background, so neither the mailer's timing nor its errors leak into the response.
     */
    async requestPasswordReset(email: string): Promise<void> {
      background.run('password-reset-email', async () => {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return;

        const token = generateOpaqueToken();
        const now = new Date();
        await prisma.$transaction([
          // A new request invalidates previously unused links.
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

        // Joining paths preserves any sub-path in APP_URL (e.g. https://x.com/app).
        const resetUrl = new URL(`${config.appUrl.replace(/\/+$/, '')}/reset-password`);
        resetUrl.searchParams.set('token', token);
        await mailer.sendPasswordReset({ to: user.email, resetUrl: resetUrl.toString() });
      });
    },

    /** Sets the new password, consumes the token and logs out all sessions. */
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
