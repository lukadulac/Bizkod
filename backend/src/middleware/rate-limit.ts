import { rateLimit } from 'express-rate-limit';
import type { Config } from '../config/env.js';
import { Errors } from '../lib/errors.js';

/**
 * Limit po IP-u, poseban brojač po ruti. In-memory store je svesno pojednostavljenje
 * (jedna instanca); za horizontalno skaliranje → Redis store. Iza reverse proxy-ja obavezno
 * podesiti TRUST_PROXY, inače svi korisnici dele IP proxy-ja (jedan brojač za sve).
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
