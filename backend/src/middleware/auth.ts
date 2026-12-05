import type { RequestHandler } from 'express';
import type { Config } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import { Errors } from '../lib/errors.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';

/** Zahteva važeći access token (`Authorization: Bearer ...`) i postavlja `req.user`. */
export function requireAuth(config: Pick<Config, 'jwtAccessSecret'>): RequestHandler {
  return (req, _res, next) => {
    // Šema je case-insensitive (RFC 9110), dozvoljen je višestruki razmak.
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token) return next(Errors.unauthorized());

    const subject = verifyAccessToken(token, config.jwtAccessSecret);
    if (!subject) return next(Errors.unauthorized());

    req.user = subject;
    next();
  };
}

/** Koristi se posle `requireAuth`. Uloga se čita iz tokena. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(Errors.unauthorized());
    if (!roles.includes(req.user.role)) return next(Errors.forbidden());
    next();
  };
}
