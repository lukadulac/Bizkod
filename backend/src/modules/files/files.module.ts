import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { Errors } from '../../lib/errors.js';
import { caller, idParam } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { createFilesService } from './files.service.js';

// Scope: image uploads, serving, attach and cleanup. Rules: ADR 0006, spec 0002 "Files". Ticket 05.
// Other modules use attachFiles / fileUrls from files.service.ts.
const uploadBody = z.object({ purpose: z.enum(['avatar', 'service_photo', 'review_photo']) });

export const filesModule: FeatureModule = {
  name: 'files',
  router: (ctx: AppContext) => {
    const router = Router();
    const service = createFilesService(ctx);

    const parseUpload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: ctx.config.uploadMaxBytes, files: 1, fields: 5 },
    }).single('file');
    const receiveFile: RequestHandler = (req, res, next) => {
      parseUpload(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          return next(err.code === 'LIMIT_FILE_SIZE' ? Errors.fileTooLarge(ctx.config.uploadMaxBytes) : Errors.validation({ file: [err.message] }));
        }
        next(err);
      });
    };

    router.post('/files', requireAuth(ctx.config), createRateLimiter(ctx.config, { multiplier: 10 }), receiveFile, async (req, res) => {
      const body = uploadBody.safeParse(req.body ?? {});
      if (!body.success) throw Errors.validation(z.flattenError(body.error).fieldErrors);
      if (!req.file) throw Errors.validation({ file: ['Attach an image in the "file" field.'] });
      res.status(201).json({ file: await service.upload(caller(req).id, body.data.purpose, req.file.buffer) });
    });

    const serve = (variant: 'full' | 'thumbnail'): RequestHandler => async (req, res) => {
      const object = await service.open(idParam(req), variant);
      res.set({
        'Content-Type': object.contentType,
        'Content-Length': String(object.size),
        // Ids are random and the bytes never change.
        'Cache-Control': 'public, max-age=86400',
        // The web app runs on another origin; helmet's default (same-origin) would block <img>.
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });
      object.stream.pipe(res);
    };
    router.get('/files/:id', serve('full'));
    router.get('/files/:id/thumbnail', serve('thumbnail'));
    return router;
  },
};
