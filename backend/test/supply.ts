// Supply-side test helpers (services, photos, subscriptions), built on the shared factories.
import request from 'supertest';
import type { Express } from 'express';
import { prisma } from './helpers.js';
import { png } from './images.js';

export async function categoryIds(...slugs: string[]): Promise<string[]> {
  const rows = await prisma.category.findMany({ where: { slug: { in: slugs } } });
  return slugs.map((s) => rows.find((r) => r.slug === s)!.id);
}

/** Uploads `count` service photos through the API and returns their ids. */
export async function uploadPhotos(app: Express, auth: string, count = 1, purpose = 'service_photo'): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const res = await request(app).post('/api/files').set('Authorization', auth).field('purpose', purpose).attach('file', await png(), 'p.png');
    if (res.status !== 201) throw new Error(`upload failed: ${res.status} ${JSON.stringify(res.body)}`);
    ids.push(res.body.file.id as string);
  }
  return ids;
}

export async function validServiceBody(cityId: string, overrides: Record<string, unknown> = {}) {
  return {
    title: 'Tapas crawl with a local',
    description: 'Four bars in Gràcia where the locals actually eat, with stories in between.',
    priceAmount: 4500,
    durationMinutes: 180,
    maxGuests: 6,
    meetingPoint: 'Plaça del Sol, by the fountain',
    latitude: 41.4023,
    longitude: 2.1568,
    cityId,
    categoryIds: await categoryIds('food-drink', 'solo-friendly'),
    ...overrides,
  };
}
