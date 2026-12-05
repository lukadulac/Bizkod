import type { RequestHandler } from 'express';
import { z } from 'zod';
import { Errors } from '../lib/errors.js';

/** Validates and normalizes `req.body`; per-field errors go into `error.details`. */
export function validate(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return next(Errors.validation(z.flattenError(result.error).fieldErrors));
    }
    req.body = result.data;
    next();
  };
}
