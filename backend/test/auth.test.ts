import { Router } from 'express';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config/env.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { buildTestApp, prisma, resetDb, validGuide, validTourist } from './helpers.js';

const MINUTE = 60_000;

beforeEach(async () => {
  await resetDb();
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await prisma.$disconnect();
});

type Api = ReturnType<typeof buildTestApp>['api'];

async function register(api: Api, body: Record<string, unknown> = validTourist) {
  return api().post('/api/auth/register').send(body);
}

async function login(api: Api, email: string = validTourist.email, password: string = validTourist.password) {
  return api().post('/api/auth/login').send({ email, password });
}

async function registerAndLogin(api: Api, user: typeof validTourist | typeof validGuide = validTourist) {
  await register(api, user);
  const res = await login(api, user.email, user.password);
  return res.body as { accessToken: string; refreshToken: string; user: { id: string; role: string } };
}

async function resetTokenFrom({ mailer, background }: Pick<ReturnType<typeof buildTestApp>, 'mailer' | 'background'>) {
  await background.drain();
  const last = mailer.sent.at(-1);
  if (!last) throw new Error('no reset email sent');
  const token = new URL(last.resetUrl).searchParams.get('token');
  if (!token) throw new Error('no token in reset url');
  return token;
}

describe('POST /api/auth/register', () => {
  it('creates a user and returns it without tokens or password hash', async () => {
    const { api } = buildTestApp();
    const res = await register(api);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: 'ana@example.com',
      firstName: 'Ana',
      lastName: 'Anić',
      role: 'tourist',
      createdAt: expect.any(String),
    });
    expect(res.body).not.toHaveProperty('accessToken');
    expect(res.body).not.toHaveProperty('refreshToken');
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('requires a phone number from a tourist and saves it on the profile', async () => {
    const { api } = buildTestApp();
    const { phone: _phone, ...withoutPhone } = validTourist;
    const missing = await register(api, withoutPhone);
    expect(missing.status).toBe(400);
    expect(missing.body.error.details.phone).toEqual(['Required.']);
    const bad = await register(api, { ...validTourist, phone: '0601234567' });
    expect(bad.status).toBe(400);

    const res = await register(api, validTourist);
    expect(res.status).toBe(201);
    const profile = await prisma.profile.findUniqueOrThrow({ where: { userId: res.body.user.id } });
    expect(profile.phone).toBe(validTourist.phone);
  });

  it('registers a guide', async () => {
    const { api } = buildTestApp();
    const res = await register(api, validGuide);
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('guide');
  });

  it('normalizes email (trim + lowercase) and rejects duplicates case-insensitively', async () => {
    const { api } = buildTestApp();
    const first = await register(api, { ...validTourist, email: '  Ana@Example.COM ' });
    expect(first.body.user.email).toBe('ana@example.com');

    const dup = await register(api, { ...validTourist, email: 'ANA@example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects role "admin"', async () => {
    const { api } = buildTestApp();
    const res = await register(api, { ...validTourist, role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns field-level details for invalid input', async () => {
    const { api } = buildTestApp();
    const res = await register(api, { ...validTourist, email: 'not-an-email', password: 'short', firstName: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = Object.keys(res.body.error.details);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password', 'firstName']));
  });
});

describe('POST /api/auth/login', () => {
  it('returns tokens and the public user', async () => {
    const { api } = buildTestApp();
    await register(api);
    const res = await login(api, ' ANA@example.com ');

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: 'ana@example.com', role: 'tourist' });
    expect(JSON.stringify(res.body.user)).not.toMatch(/password/i);
  });

  it('gives the same 401 for wrong password and unknown email', async () => {
    const { api } = buildTestApp();
    await register(api);

    const wrongPassword = await login(api, validTourist.email, 'pogresna-lozinka');
    const unknownEmail = await login(api, 'nema@example.com', 'pogresna-lozinka');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user with a valid access token', async () => {
    const { api } = buildTestApp();
    const { accessToken } = await registerAndLogin(api);

    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'ana@example.com', firstName: 'Ana', role: 'tourist' });
  });

  it('accepts a case-insensitive Bearer scheme', async () => {
    const { api } = buildTestApp();
    const { accessToken } = await registerAndLogin(api);
    const res = await api().get('/api/auth/me').set('Authorization', `bearer   ${accessToken}`);
    expect(res.status).toBe(200);
  });

  it('rejects missing, malformed and expired tokens with 401', async () => {
    const { api } = buildTestApp();
    const { accessToken } = await registerAndLogin(api);

    const missing = await api().get('/api/auth/me');
    const malformed = await api().get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * MINUTE);
    const expired = await api().get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);

    for (const res of [missing, malformed, expired]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });
});

describe('POST /api/auth/refresh', () => {
  it('issues a new token pair and invalidates the old refresh token (rotation)', async () => {
    const { api } = buildTestApp();
    const { refreshToken } = await registerAndLogin(api);

    const first = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.accessToken).toEqual(expect.any(String));
    expect(first.body.refreshToken).toEqual(expect.any(String));
    expect(first.body.refreshToken).not.toBe(refreshToken);

    const me = await api().get('/api/auth/me').set('Authorization', `Bearer ${first.body.accessToken}`);
    expect(me.status).toBe(200);

    const reused = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('revokes every session of the user when a revoked token is reused (theft signal)', async () => {
    const { api } = buildTestApp();
    const { refreshToken: stolen } = await registerAndLogin(api);
    const otherDevice = (await login(api)).body.refreshToken as string;

    const rotated = (await api().post('/api/auth/refresh').send({ refreshToken: stolen })).body.refreshToken as string;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + MINUTE); // after the grace period for network retries
    await api().post('/api/auth/refresh').send({ refreshToken: stolen }); // reuse

    expect((await api().post('/api/auth/refresh').send({ refreshToken: rotated })).status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refreshToken: otherDevice })).status).toBe(401);
  });

  it('does not log the user out when a client retries a refresh right away (lost response)', async () => {
    const { api } = buildTestApp();
    const { refreshToken } = await registerAndLogin(api);

    const first = await api().post('/api/auth/refresh').send({ refreshToken });
    const retry = await api().post('/api/auth/refresh').send({ refreshToken });

    expect(retry.status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refreshToken: first.body.refreshToken })).status).toBe(200);
  });

  it('handles two simultaneous refreshes with the same token without wiping sessions', async () => {
    const { api } = buildTestApp();
    const { refreshToken } = await registerAndLogin(api);

    const results = await Promise.all([
      api().post('/api/auth/refresh').send({ refreshToken }),
      api().post('/api/auth/refresh').send({ refreshToken }),
    ]);
    const winners = results.filter((r) => r.status === 200);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.status === 401)).toHaveLength(1);

    const next = await api().post('/api/auth/refresh').send({ refreshToken: winners[0]?.body.refreshToken });
    expect(next.status).toBe(200);
  });

  it('treats an old, expired rotated token as plain 401 without wiping current sessions', async () => {
    const { api } = buildTestApp();
    const { refreshToken: old } = await registerAndLogin(api);
    await api().post('/api/auth/refresh').send({ refreshToken: old });

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * MINUTE);
    const current = (await login(api)).body.refreshToken as string;

    expect((await api().post('/api/auth/refresh').send({ refreshToken: old })).status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refreshToken: current })).status).toBe(200);
  });

  it('rejects unknown and expired refresh tokens', async () => {
    const { api } = buildTestApp();
    const { refreshToken } = await registerAndLogin(api);

    const unknown = await api().post('/api/auth/refresh').send({ refreshToken: 'nepostojeci-token' });
    expect(unknown.status).toBe(401);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * MINUTE);
    const expired = await api().post('/api/auth/refresh').send({ refreshToken });
    expect(expired.status).toBe(401);
    expect(expired.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes only the given session and is idempotent', async () => {
    const { api } = buildTestApp();
    const { refreshToken: phone } = await registerAndLogin(api);
    const laptop = (await login(api)).body.refreshToken as string;

    const out = await api().post('/api/auth/logout').send({ refreshToken: phone });
    expect(out.status).toBe(204);

    expect((await api().post('/api/auth/refresh').send({ refreshToken: phone })).status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refreshToken: laptop })).status).toBe(200);

    const again = await api().post('/api/auth/logout').send({ refreshToken: phone });
    expect(again.status).toBe(204);
  });

  it('requires a refresh token in the body', async () => {
    const { api } = buildTestApp();
    const res = await api().post('/api/auth/logout').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('password reset', () => {
  it('returns 202 for both existing and unknown emails, but only emails existing users', async () => {
    const { api, mailer, background } = buildTestApp();
    await register(api);

    const known = await api().post('/api/auth/forgot-password').send({ email: 'ANA@example.com' });
    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nema@example.com' });

    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body);
    await background.drain();
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.to).toBe('ana@example.com');
  });

  it('sets a new password, invalidates the old one and logs out every session', async () => {
    const ctx = buildTestApp();
    const { api } = ctx;
    const { refreshToken } = await registerAndLogin(api);

    await api().post('/api/auth/forgot-password').send({ email: validTourist.email });
    const token = await resetTokenFrom(ctx);

    const reset = await api().post('/api/auth/reset-password').send({ token, newPassword: 'nova-lozinka-123' });
    expect(reset.status).toBe(204);

    expect((await login(api, validTourist.email, validTourist.password)).status).toBe(401);
    expect((await login(api, validTourist.email, 'nova-lozinka-123')).status).toBe(200);
    expect((await api().post('/api/auth/refresh').send({ refreshToken })).status).toBe(401);
  });

  it('rejects a reset token used twice', async () => {
    const ctx = buildTestApp();
    const { api } = ctx;
    await register(api);
    await api().post('/api/auth/forgot-password').send({ email: validTourist.email });
    const token = await resetTokenFrom(ctx);

    await api().post('/api/auth/reset-password').send({ token, newPassword: 'nova-lozinka-123' });
    const second = await api().post('/api/auth/reset-password').send({ token, newPassword: 'jos-novija-123' });

    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('rejects an expired reset token', async () => {
    const ctx = buildTestApp();
    const { api } = ctx;
    await register(api);
    await api().post('/api/auth/forgot-password').send({ email: validTourist.email });
    const token = await resetTokenFrom(ctx);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 61 * MINUTE);
    const res = await api().post('/api/auth/reset-password').send({ token, newPassword: 'nova-lozinka-123' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('still answers 202 when the mailer fails', async () => {
    const failingMailer = { sendPasswordReset: async () => { throw new Error('smtp down'); } };
    const { api, background } = buildTestApp({ mailer: failingMailer });
    await register(api);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await api().post('/api/auth/forgot-password').send({ email: validTourist.email });
    await background.drain();

    expect(res.status).toBe(202);
    spy.mockRestore();
  });

  it('keeps the APP_URL sub-path in the reset link', async () => {
    const ctx = buildTestApp({ config: { appUrl: 'https://example.com/app' } });
    await register(ctx.api);
    await ctx.api().post('/api/auth/forgot-password').send({ email: validTourist.email });
    await ctx.background.drain();
    expect(ctx.mailer.sent[0]?.resetUrl).toMatch(/^https:\/\/example\.com\/app\/reset-password\?token=/);
  });

  it('validates the new password', async () => {
    const { api } = buildTestApp();
    const res = await api().post('/api/auth/reset-password').send({ token: 'x', newPassword: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('requireAuth + requireRole', () => {
  function appWithGuideOnlyRoute() {
    const config = loadConfig();
    const router = Router();
    router.get('/test/guide-only', requireAuth(config), requireRole('guide'), (req, res) => {
      res.json({ ok: true, userId: req.user?.id });
    });
    return buildTestApp({ extraRoutes: router });
  }

  it('returns 403 for the wrong role and 200 for the right one', async () => {
    const { api } = appWithGuideOnlyRoute();
    const tourist = await registerAndLogin(api, validTourist);
    const guide = await registerAndLogin(api, validGuide);

    const forbidden = await api().get('/test/guide-only').set('Authorization', `Bearer ${tourist.accessToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const ok = await api().get('/test/guide-only').set('Authorization', `Bearer ${guide.accessToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true, userId: guide.user.id });
  });

  it('returns 401 without a token', async () => {
    const { api } = appWithGuideOnlyRoute();
    const res = await api().get('/test/guide-only');
    expect(res.status).toBe(401);
  });
});

describe('deactivated users', () => {
  async function deactivate(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { deactivatedAt: new Date() } });
  }

  it('refuses login with correct credentials, with the same error as a wrong password', async () => {
    const { api } = buildTestApp();
    const { user } = await registerAndLogin(api);
    await deactivate(user.id);

    const res = await login(api);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body).not.toHaveProperty('accessToken');
  });

  it('refuses refresh and deletes all of the user\'s sessions', async () => {
    const { api } = buildTestApp();
    const first = await registerAndLogin(api);
    const second = await login(api);
    await deactivate(first.user.id);

    const res = await api().post('/api/auth/refresh').send({ refreshToken: first.refreshToken });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    expect(await prisma.refreshToken.count({ where: { userId: first.user.id } })).toBe(0);

    const other = await api().post('/api/auth/refresh').send({ refreshToken: second.body.refreshToken });
    expect(other.status).toBe(401);
  });

  it('rejects /me with a still-valid access token', async () => {
    const { api } = buildTestApp();
    const { accessToken, user } = await registerAndLogin(api);
    await deactivate(user.id);

    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('does not affect other, active users', async () => {
    const { api } = buildTestApp();
    const tourist = await registerAndLogin(api);
    const guide = await registerAndLogin(api, validGuide);
    await deactivate(tourist.user.id);

    expect((await login(api, validGuide.email, validGuide.password)).status).toBe(200);
    const refreshed = await api().post('/api/auth/refresh').send({ refreshToken: guide.refreshToken });
    expect(refreshed.status).toBe(200);
  });
});

describe('rate limiting', () => {
  it('blocks login after the configured number of attempts', async () => {
    const { api } = buildTestApp({ config: { authRateLimitMax: 3 } });

    for (let i = 0; i < 3; i++) {
      expect((await login(api, 'nema@example.com', 'pogresna-lozinka')).status).toBe(401);
    }
    const blocked = await login(api, 'nema@example.com', 'pogresna-lozinka');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('errors', () => {
  it('returns a JSON 404 in the standard error shape for unknown routes', async () => {
    const { api } = buildTestApp();
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for malformed JSON', async () => {
    const { api } = buildTestApp();
    const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
