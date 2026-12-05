import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { createFilesService } from '../src/modules/files/files.service.js';
import { InMemoryStorage } from '../src/providers/storage.js';
import { createUser } from './factories.js';
import { buildTestApp, prisma, resetDb } from './helpers.js';
import { jpegWithGps, png } from './images.js';

const storage = new InMemoryStorage();
const { api, ctx, clock } = buildTestApp({ storage, config: { uploadMaxBytes: 300_000 } });
const files = createFilesService(ctx);

beforeEach(async () => {
  await resetDb();
  storage.objects.clear();
});

function upload(auth: string, data: Buffer, purpose = 'service_photo', filename = 'photo.jpg') {
  return api().post('/api/files').set('Authorization', auth).field('purpose', purpose).attach('file', data, filename);
}

describe('POST /api/files', () => {
  it('re-encodes to WebP without EXIF/GPS, caps the size and writes a thumbnail', async () => {
    const { user, auth } = await createUser('guide');
    const original = await jpegWithGps();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const res = await upload(auth, original, 'service_photo', 'my home in barcelona.jpg').expect(201);
    expect(res.body.file).toMatchObject({ purpose: 'service_photo', width: 1600, height: 800 });
    expect(res.body.file.url).toBe(`/api/files/${res.body.file.id}`);

    const row = await prisma.file.findUniqueOrThrow({ where: { id: res.body.file.id } });
    expect(row).toMatchObject({ ownerId: user.id, status: 'pending', mimeType: 'image/webp' });
    expect(row.storageKey).toMatch(/^service_photo\/2030\/03\/[0-9a-f-]{36}\.webp$/);
    expect(row.storageKey).not.toContain('home');

    const stored = storage.objects.get(row.storageKey)!.data;
    const meta = await sharp(stored).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(stored.includes(Buffer.from('home-address-secret'))).toBe(false);

    const thumb = await api().get(res.body.file.thumbnailUrl).expect(200);
    expect(thumb.headers['content-type']).toBe('image/webp');
    expect((await sharp(thumb.body as Buffer).metadata()).width).toBe(400);
    await api().get(res.body.file.url).expect(200);
  });

  it('rejects non-images and disguised files with 415', async () => {
    const { auth } = await createUser('tourist');
    const res = await upload(auth, Buffer.from('%PDF-1.4 not an image at all'), 'avatar', 'cat.jpg').expect(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    await upload(auth, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'avatar', 'x.png').expect(415);
  });

  it('rejects files over the limit with 413', async () => {
    const { auth } = await createUser('tourist');
    const big = Buffer.concat([await png(), Buffer.alloc(400_000)]);
    const res = await upload(auth, big, 'avatar').expect(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('validates purpose and requires a login', async () => {
    const { auth } = await createUser('tourist');
    await upload(auth, await png(), 'banner').expect(400);
    await api().post('/api/files').attach('file', await png(), 'a.png').field('purpose', 'avatar').expect(401);
  });
});

describe('attachFiles and serving', () => {
  it('attaches own pending files and refuses others\' files, wrong purposes and reuse', async () => {
    const owner = await createUser('guide');
    const other = await createUser('guide');
    const photo = (await upload(owner.auth, await png(), 'service_photo').expect(201)).body.file;
    const avatar = (await upload(owner.auth, await png(), 'avatar').expect(201)).body.file;

    const attach = (ownerId: string, fileIds: string[], purpose: 'service_photo' | 'avatar' = 'service_photo') =>
      prisma.$transaction((tx) => files.attachFiles(tx, { ownerId, fileIds, purpose }));

    await expect(attach(other.user.id, [photo.id])).rejects.toMatchObject({ status: 404 });
    await expect(attach(owner.user.id, [avatar.id])).rejects.toMatchObject({ status: 409 });
    await expect(attach(owner.user.id, [photo.id])).resolves.toHaveLength(1);
    expect(await prisma.file.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ status: 'ready' });
    await expect(attach(owner.user.id, [photo.id])).rejects.toMatchObject({ status: 409 });
  });

  it('does not serve a review photo before its review is published', async () => {
    const { auth } = await createUser('tourist');
    const photo = (await upload(auth, await png(), 'review_photo').expect(201)).body.file;
    await api().get(photo.url).expect(404);
    await api().get('/api/files/00000000-0000-0000-0000-000000000000').expect(404);
  });

  it('the cleanup job deletes pending uploads older than 24 h', async () => {
    const { auth } = await createUser('tourist');
    const admin = await createUser('admin');
    const old = (await upload(auth, await png(), 'avatar').expect(201)).body.file;
    clock.advance({ hours: 23 });
    const fresh = (await upload(auth, await png(), 'avatar').expect(201)).body.file;
    clock.advance({ hours: 2 });

    const res = await api().post('/api/admin/jobs/run').set('Authorization', admin.auth).expect(200);
    expect(res.body.jobs.cleanupPendingFiles).toBe(1);
    expect(await prisma.file.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.file.findUnique({ where: { id: fresh.id } })).not.toBeNull();
    expect(storage.objects.size).toBe(2); // fresh: full + thumbnail

    const again = await api().post('/api/admin/jobs/run').set('Authorization', admin.auth).expect(200);
    expect(again.body.jobs.cleanupPendingFiles).toBe(0);
  });
});
