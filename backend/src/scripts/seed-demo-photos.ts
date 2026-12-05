// Demo photos (not for production): a stock portrait for every demo user and two to three photos
// per demo Service. The originals are in backend/seed-images (sources and licenses in its
// CREDITS.md). They are encoded like uploads (WebP, ≤ 1600 px, 400 px thumbnail) and attached as
// `ready` files with stable ids, so re-running the seed reuses them.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { File } from '../generated/prisma/client.js';
import type { FilePurpose } from '../generated/prisma/enums.js';
import type { PrismaClient } from '../lib/prisma.js';
import { encodeImage, thumbnailKey } from '../modules/files/files.service.js';
import type { StorageProvider } from '../providers/storage.js';

const IMAGES_DIR = path.resolve(import.meta.dirname, '../../seed-images');
const FOLDER: Record<Exclude<FilePurpose, 'review_photo'>, string> = { avatar: 'avatars', service_photo: 'services' };

/** Storage key of a demo image, e.g. "avatar/demo/jelena.webp". */
const keyOf = (purpose: keyof typeof FOLDER, name: string) => `${purpose}/demo/${name}.webp`;

/** A uuid derived from the storage key, so every run finds the same `files` row. */
function fileIdOf(storageKey: string): string {
  const h = createHash('sha256').update(`bizkod-demo-photo:${storageKey}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function createDemoPhotos(prisma: PrismaClient, storage: StorageProvider) {
  /** Encodes and stores `seed-images/<folder>/<name>.jpg` unless its row and bytes already exist. */
  async function store(ownerId: string, purpose: keyof typeof FOLDER, name: string): Promise<File> {
    const storageKey = keyOf(purpose, name);
    const id = fileIdOf(storageKey);
    const existing = await prisma.file.findUnique({ where: { id } });
    const stored = await storage.getStream(storageKey);
    stored?.stream.destroy();
    if (existing && stored) return existing;

    const { image, thumb } = await encodeImage(await readFile(path.join(IMAGES_DIR, FOLDER[purpose], `${name}.jpg`)));
    await storage.put(storageKey, image.data, 'image/webp');
    await storage.put(thumbnailKey(storageKey), thumb, 'image/webp');
    const data = {
      ownerId,
      purpose,
      storageKey,
      mimeType: 'image/webp',
      sizeBytes: image.data.length,
      width: image.info.width,
      height: image.info.height,
      checksumSha256: createHash('sha256').update(image.data).digest('hex'),
      status: 'ready' as const,
      attachedAt: new Date(),
    };
    return prisma.file.upsert({ where: { id }, create: { id, ...data }, update: data });
  }

  return {
    /** Sets `seed-images/avatars/<name>.jpg` as the profile photo, unless the user has picked their own. */
    async avatar(userId: string, name: string) {
      const profile = await prisma.profile.findUniqueOrThrow({ where: { userId } });
      const fileId = fileIdOf(keyOf('avatar', name));
      if (profile.avatarFileId && profile.avatarFileId !== fileId) return;
      await store(userId, 'avatar', name);
      if (profile.avatarFileId !== fileId) await prisma.profile.update({ where: { userId }, data: { avatarFileId: fileId } });
    },

    /** Attaches `seed-images/services/<name>.jpg` files in order (the first is the cover), unless the Host has changed the photos. */
    async servicePhotos(serviceId: string, guideId: string, names: string[]) {
      const fileIds = new Set(names.map((name) => fileIdOf(keyOf('service_photo', name))));
      const current = await prisma.servicePhoto.findMany({ where: { serviceId } });
      if (current.some((photo) => !fileIds.has(photo.fileId))) return;
      for (const [sortOrder, name] of names.entries()) {
        const file = await store(guideId, 'service_photo', name);
        await prisma.servicePhoto.upsert({
          where: { serviceId_fileId: { serviceId, fileId: file.id } },
          create: { serviceId, fileId: file.id, sortOrder },
          update: { sortOrder },
        });
      }
    },
  };
}

export type DemoPhotos = ReturnType<typeof createDemoPhotos>;
