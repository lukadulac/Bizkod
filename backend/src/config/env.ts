import type { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.url().default('http://localhost:8081'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:8081'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
  ACCESS_TOKEN_TTL: z.string().regex(/^\d+[smhd]$/, 'use e.g. 15m, 1h').default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(60),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  // Express `trust proxy`: false (direct), number of hops (e.g. 1) or a list of IPs/subnets.
  // `true` is rejected: then req.ip is the leftmost X-Forwarded-For, which the client chooses,
  // so every request could get a new rate-limit bucket.
  TRUST_PROXY: z
    .string()
    .trim()
    .refine((v) => v.toLowerCase() !== 'true', {
      message: 'true is unsafe (bypasses rate limiting); use a hop count (e.g. 1) or a list of proxy IPs/subnets',
    })
    .default('false'),
});

function parseTrustProxy(value: string): false | number | string {
  if (value === 'false') return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}

export interface Config {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  appUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  jwtAccessSecret: string;
  accessTokenTtl: NonNullable<SignOptions['expiresIn']>;
  refreshTokenTtlDays: number;
  passwordResetTtlMinutes: number;
  authRateLimitMax: number;
  authRateLimitWindowMs: number;
  trustProxy: false | number | string;
}

/** Reads and validates env variables. Throws (without secret values) if something is missing. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const e = parsed.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    appUrl: e.APP_URL,
    corsOrigins: e.CORS_ORIGIN.split(',').map((o) => o.trim()),
    databaseUrl: e.DATABASE_URL,
    jwtAccessSecret: e.JWT_ACCESS_SECRET,
    accessTokenTtl: e.ACCESS_TOKEN_TTL as Config['accessTokenTtl'],
    refreshTokenTtlDays: e.REFRESH_TOKEN_TTL_DAYS,
    passwordResetTtlMinutes: e.PASSWORD_RESET_TTL_MINUTES,
    authRateLimitMax: e.AUTH_RATE_LIMIT_MAX,
    authRateLimitWindowMs: e.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60_000,
    trustProxy: parseTrustProxy(e.TRUST_PROXY),
  };
}
