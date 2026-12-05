import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Config } from '../../config/env.js';
import { Role } from '../../generated/prisma/enums.js';

export interface AccessTokenSubject {
  id: string;
  role: Role;
}

const ALGORITHM = 'HS256';
const ROLES = new Set<string>(Object.values(Role));

export function signAccessToken(subject: AccessTokenSubject, config: Config): string {
  return jwt.sign({ role: subject.role }, config.jwtAccessSecret, {
    algorithm: ALGORITHM,
    subject: subject.id,
    expiresIn: config.accessTokenTtl,
  });
}

/** Vraća subjekat ili `null` ako je token nevažeći, istekao ili neispravnog oblika. */
export function verifyAccessToken(token: string, secret: string): AccessTokenSubject | null {
  try {
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    if (typeof payload === 'string') return null;
    const { sub, role } = payload as { sub?: unknown; role?: unknown };
    if (typeof sub !== 'string' || typeof role !== 'string' || !ROLES.has(role)) return null;
    return { id: sub, role: role as Role };
  } catch {
    return null;
  }
}

/** Nasumičan token visoke entropije (refresh, reset). Klijent dobija ovo, baza samo heš. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 je dovoljan za tokene od 256 bita (nije lozinka) i omogućava lookup po hešu. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
