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

  // Marketplace rules (spec 0002, "Configuration"). Durations are whole hours or days.
  COMMISSION_BPS: z.coerce.number().int().min(0).max(10_000).default(1000),
  BOOKING_RESPOND_HOURS: z.coerce.number().int().positive().default(24),
  BOOKING_PAY_RETRY_HOURS: z.coerce.number().int().positive().default(12),
  BOOKING_MIN_LEAD_HOURS: z.coerce.number().int().min(0).default(2),
  FREE_CANCELLATION_HOURS: z.coerce.number().int().min(0).default(48),
  SUBSCRIPTION_GRACE_DAYS: z.coerce.number().int().min(0).default(3),
  SUBSCRIPTION_RETRY_HOURS: z.coerce.number().int().positive().default(24),
  NO_SHOW_REPORT_HOURS: z.coerce.number().int().positive().default(48),
  REVIEW_WINDOW_DAYS: z.coerce.number().int().positive().default(14),
  // Uploads and storage (ADR 0006).
  UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  PENDING_FILE_TTL_HOURS: z.coerce.number().int().positive().default(24),
  // Only the local driver exists for now; "s3" is the planned next adapter.
  STORAGE_DRIVER: z.enum(['local']).default('local'),
  STORAGE_LOCAL_DIR: z.string().trim().min(1).default('uploads'),
  // Only the demo provider exists for now (ADR 0005).
  PAYMENT_PROVIDER: z.enum(['demo']).default('demo'),
  // Background job interval; 0 turns the timer off (tests).
  JOBS_INTERVAL_SECONDS: z.coerce.number().int().min(0).default(60),
  // AI assistant (spec 0004, ADR 0007). Without a key the assistant answers 503; the rest works.
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  ASSISTANT_MODEL: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+\/[A-Za-z0-9.\-]+$/, 'use the provider/model format, e.g. anthropic/claude-haiku-5-5')
    .default('anthropic/claude-haiku-5-5'),
  ASSISTANT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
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
  commissionBps: number;
  bookingRespondHours: number;
  bookingPayRetryHours: number;
  bookingMinLeadHours: number;
  freeCancellationHours: number;
  subscriptionGraceDays: number;
  subscriptionRetryHours: number;
  noShowReportHours: number;
  reviewWindowDays: number;
  uploadMaxBytes: number;
  pendingFileTtlHours: number;
  storageDriver: 'local';
  storageLocalDir: string;
  paymentProvider: 'demo';
  jobsIntervalSeconds: number;
  /** Empty when not set: the assistant is then unavailable. */
  anthropicApiKey: string | null;
  assistantModel: `${string}/${string}`;
  /** Assistant messages per IP per AUTH_RATE_LIMIT_WINDOW_MINUTES. */
  assistantRateLimitMax: number;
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
    commissionBps: e.COMMISSION_BPS,
    bookingRespondHours: e.BOOKING_RESPOND_HOURS,
    bookingPayRetryHours: e.BOOKING_PAY_RETRY_HOURS,
    bookingMinLeadHours: e.BOOKING_MIN_LEAD_HOURS,
    freeCancellationHours: e.FREE_CANCELLATION_HOURS,
    subscriptionGraceDays: e.SUBSCRIPTION_GRACE_DAYS,
    subscriptionRetryHours: e.SUBSCRIPTION_RETRY_HOURS,
    noShowReportHours: e.NO_SHOW_REPORT_HOURS,
    reviewWindowDays: e.REVIEW_WINDOW_DAYS,
    uploadMaxBytes: e.UPLOAD_MAX_BYTES,
    pendingFileTtlHours: e.PENDING_FILE_TTL_HOURS,
    storageDriver: e.STORAGE_DRIVER,
    storageLocalDir: e.STORAGE_LOCAL_DIR,
    paymentProvider: e.PAYMENT_PROVIDER,
    jobsIntervalSeconds: e.JOBS_INTERVAL_SECONDS,
    anthropicApiKey: e.ANTHROPIC_API_KEY || null,
    assistantModel: e.ASSISTANT_MODEL as Config['assistantModel'],
    assistantRateLimitMax: e.ASSISTANT_RATE_LIMIT_MAX,
  };
}
