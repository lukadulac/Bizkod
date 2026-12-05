import { createHash, randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import sharp, { type OutputInfo } from 'sharp';
import type { AppContext } from '../../app-context.js';
import type { File, Prisma } from '../../generated/prisma/client.js';
import type { FilePurpose } from '../../generated/prisma/enums.js';
import { Errors } from '../../lib/errors.js';

/** Real types we accept, read from the bytes (ADR 0006). The client's name and Content-Type are ignored. */
const ACCEPTED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_SIDE = 1600;
const THUMB_SIDE = 400;

/** How many files of each purpose one owner can attach to one place (spec 0002, "Files"). */
export const FILE_LIMITS: Record<FilePurpose, number> = { avatar: 1, service_photo: 10, review_photo: 5 };

export function thumbnailKey(storageKey: string): string {
  return storageKey.replace(/\.webp$/, '_thumb.webp');
}

/** URLs the app loads an image from. Served by id through the API, so access rules can apply. */
export function fileUrls(file: Pick<File, 'id'>): { url: string; thumbnailUrl: string } {
  return { url: `/api/files/${file.id}`, thumbnailUrl: `/api/files/${file.id}/thumbnail` };
}

/** `{ id, url, thumbnailUrl }` for a file, or null. */
export function imageView(file: Pick<File, 'id'> | null | undefined) {
  return file ? { id: file.id, ...fileUrls(file) } : null;
}

/**
 * Re-encodes an image the way every stored file is (ADR 0006): WebP with the long side ≤ 1600 px and
 * all metadata (EXIF/GPS) dropped, plus a 400 px thumbnail. Throws if libvips can't decode the bytes.
 */
export async function encodeImage(data: Buffer): Promise<{ image: { data: Buffer; info: OutputInfo }; thumb: Buffer }> {
  // rotate() applies the EXIF orientation before the metadata is dropped (sharp drops it by default).
  const source = sharp(data, { failOn: 'error' }).rotate();
  const image = await source
    .clone()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const thumb = await source
    .clone()
    .resize({ width: THUMB_SIDE, height: THUMB_SIDE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();
  return { image, thumb };
}

export function createFilesService({ prisma, storage, clock, config }: AppContext) {
  async function removeStored(files: Pick<File, 'storageKey'>[]) {
    for (const f of files) {
      await storage.delete(f.storageKey);
      await storage.delete(thumbnailKey(f.storageKey));
    }
  }

  return {
    /**
     * Checks the real type, re-encodes to WebP (long side ≤ 1600 px, all metadata including
     * EXIF/GPS dropped), writes a 400 px thumbnail and creates a `pending` row.
     */
    async upload(ownerId: string, purpose: FilePurpose, data: Buffer) {
      const type = await fileTypeFromBuffer(data);
      if (!type || !ACCEPTED_MIME.has(type.mime)) throw Errors.unsupportedFileType();

      let image: { data: Buffer; info: OutputInfo };
      let thumb: Buffer;
      try {
        ({ image, thumb } = await encodeImage(data));
      } catch {
        // Corrupt image, or a format libvips can't decode (e.g. HEVC-encoded HEIC).
        throw Errors.unsupportedFileType();
      }

      const now = clock.now();
      const month = String(now.getUTCMonth() + 1).padStart(2, '0');
      const storageKey = `${purpose}/${now.getUTCFullYear()}/${month}/${randomUUID()}.webp`;
      await storage.put(storageKey, image.data, 'image/webp');
      await storage.put(thumbnailKey(storageKey), thumb, 'image/webp');

      const file = await prisma.file.create({
        data: {
          ownerId,
          purpose,
          storageKey,
          mimeType: 'image/webp',
          sizeBytes: image.data.length,
          width: image.info.width,
          height: image.info.height,
          checksumSha256: createHash('sha256').update(image.data).digest('hex'),
          status: 'pending',
          createdAt: now,
        },
      });
      return { id: file.id, purpose, width: file.width, height: file.height, ...fileUrls(file) };
    },

    /**
     * Attaches the caller's own pending files, in the caller's transaction (spec 0003 contract).
     * Unknown or someone else's file → 404; wrong purpose or already attached → 409.
     */
    async attachFiles(tx: Prisma.TransactionClient, input: { ownerId: string; fileIds: string[]; purpose: FilePurpose }): Promise<File[]> {
      const ids = [...new Set(input.fileIds)];
      if (ids.length === 0) return [];
      const files = await tx.file.findMany({ where: { id: { in: ids } } });
      if (files.length !== ids.length || files.some((f) => f.ownerId !== input.ownerId)) throw Errors.notFound();
      if (files.some((f) => f.purpose !== input.purpose)) throw Errors.invalidState(`Upload these files with purpose "${input.purpose}".`);
      const { count } = await tx.file.updateMany({
        where: { id: { in: ids }, status: 'pending' },
        data: { status: 'ready', attachedAt: clock.now() },
      });
      if (count !== ids.length) throw Errors.invalidState('A file is already attached elsewhere.');
      return ids.map((id) => files.find((f) => f.id === id)!);
    },

    /**
     * Deletes files completely (rows in the caller's transaction; call `removeStored` with the
     * result after it commits). Used when a profile photo is replaced or a Service photo removed.
     */
    async deleteRows(tx: Prisma.TransactionClient, fileIds: string[]): Promise<File[]> {
      if (fileIds.length === 0) return [];
      const files = await tx.file.findMany({ where: { id: { in: fileIds } } });
      await tx.file.deleteMany({ where: { id: { in: fileIds } } });
      return files;
    },

    removeStored,

    /** The bytes of a file, if it may be served: review photos only once their review is published. */
    async open(id: string, variant: 'full' | 'thumbnail') {
      const file = await prisma.file.findUnique({
        where: { id },
        include: { reviewPhoto: { include: { review: { select: { publishedAt: true } } } } },
      });
      if (!file) throw Errors.notFound();
      if (file.purpose === 'review_photo' && !file.reviewPhoto?.review.publishedAt) throw Errors.notFound();
      const object = await storage.getStream(variant === 'full' ? file.storageKey : thumbnailKey(file.storageKey));
      if (!object) throw Errors.notFound();
      return object;
    },

    /** Job: deletes pending uploads older than PENDING_FILE_TTL_HOURS (storage object and row). */
    async cleanupPending(): Promise<number> {
      const cutoff = new Date(clock.now().getTime() - config.pendingFileTtlHours * 3_600_000);
      const stale = await prisma.file.findMany({ where: { status: 'pending', createdAt: { lt: cutoff } }, take: 500 });
      if (stale.length === 0) return 0;
      // Conditional: a file attached in the meantime is kept.
      const { count } = await prisma.file.deleteMany({ where: { id: { in: stale.map((f) => f.id) }, status: 'pending' } });
      const remaining = new Set((await prisma.file.findMany({ where: { id: { in: stale.map((f) => f.id) } }, select: { id: true } })).map((f) => f.id));
      await removeStored(stale.filter((f) => !remaining.has(f.id)));
      return count;
    },
  };
}

export type FilesService = ReturnType<typeof createFilesService>;
