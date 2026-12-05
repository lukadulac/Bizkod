import type { RequestHandler } from 'express';
import type { Config } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import { Errors } from '../lib/errors.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';

/** Requires a valid access token (`Authorization: Bearer ...`) and sets `req.user`. */
export function requireAuth(config: Pick<Config, 'jwtAccessSecret'>): RequestHandler {
  return (req, _res, next) => {
    // The scheme is case-insensitive (RFC 9110), multiple spaces are allowed.
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token) return next(Errors.unauthorized());

    const subject = verifyAccessToken(token, config.jwtAccessSecret);
    if (!subject) return next(Errors.unauthorized());

    req.user = subject;
    next();
  };
}

/** Used after `requireAuth`. The Role is read from the token. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(Errors.unauthorized());
    if (!roles.includes(req.user.role)) return next(Errors.forbidden());
    next();
  };
}

/**
 * For public routes whose answer depends on who asks (e.g. an owner sees their own drafts).
 * No header → anonymous. A header with a bad token → 401, so a client notices an expired token.
 */
export function optionalAuth(config: Pick<Config, 'jwtAccessSecret'>): RequestHandler {
  const required = requireAuth(config);
  return (req, res, next) => {
    if (!req.headers.authorization) return next();
    required(req, res, next);
  };
}
