import { rateLimit } from 'express-rate-limit';
import type { Config } from '../config/env.js';
import { Errors } from '../lib/errors.js';

/**
 * Per-IP limit, a separate counter per route. The in-memory store is a deliberate simplification
 * (single instance); for horizontal scaling → Redis store. Behind a reverse proxy,
 * TRUST_PROXY must be set, otherwise all users share the proxy IP (one counter for everyone).
 */
export function createRateLimiter(
  config: Pick<Config, 'authRateLimitMax' | 'authRateLimitWindowMs'>,
  { multiplier = 1 }: { multiplier?: number } = {},
) {
  return rateLimit({
    windowMs: config.authRateLimitWindowMs,
    limit: config.authRateLimitMax * multiplier,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(Errors.rateLimited()),
  });
}
