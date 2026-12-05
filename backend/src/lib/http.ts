import type { Request } from 'express';
import { z } from 'zod';
import type { Role } from '../generated/prisma/enums.js';
import { Errors } from './errors.js';

/**
 * Parses `req.query` (Express 5 makes it read-only, so the `validate` middleware can't replace it).
 * Per-field errors go into `error.details`, like body validation.
 */
export function parseQuery<S extends z.ZodType>(schema: S, query: unknown): z.infer<S> {
  const result = schema.safeParse(query ?? {});
  if (!result.success) throw Errors.validation(z.flattenError(result.error).fieldErrors);
  return result.data;
}

const UUID = z.uuid();

/** A route id. Anything that isn't a uuid can't exist, so it is a 404 (never a 500 from Postgres). */
export function idParam(req: Request, name = 'id'): string {
  const value = req.params[name];
  if (typeof value !== 'string' || !UUID.safeParse(value).success) throw Errors.notFound();
  return value;
}

/** The authenticated caller (after `requireAuth`). */
export function caller(req: Request): { id: string; role: Role } {
  if (!req.user) throw Errors.unauthorized();
  return req.user;
}

// Shared zod pieces for query strings.

/** "a,b" or repeated `?x=a&x=b` → string[]. */
export const listParam = <T extends z.ZodType>(item: T) =>
  z.preprocess((value) => {
    if (value === undefined || value === '') return undefined;
    const values = Array.isArray(value) ? value : [value];
    return values.flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean);
  }, z.array(item).optional());

export const pageParams = {
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
};

/** E.164: "+" and 7–15 digits, no leading zero (same rule as the database CHECK). */
export const e164 = z
  .string()
  .trim()
  .regex(/^\+[1-9][0-9]{6,14}$/, 'Use the international format, e.g. +34600123456.');
