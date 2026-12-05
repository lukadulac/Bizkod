import type { PrismaClient } from '../lib/prisma.js';
import { slugify } from '../lib/slug.js';
import { CATEGORIES, CITIES, COUNTRY_CODES, COUNTRY_DEFAULT_TIMEZONES, MONTHLY_PLAN } from './seed-data.js';

// Shared by the dev seed (seed.ts) and the test global setup, so tests run on the same reference data.

/** Countries, launch cities, categories and the subscription plan. Safe to run in production. */
export async function seedReferenceData(prisma: PrismaClient, { log = true }: { log?: boolean } = {}) {
  const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
  for (const code of COUNTRY_CODES) {
    const name = regionNames.of(code) ?? code;
    const defaultTimezone = COUNTRY_DEFAULT_TIMEZONES[code] ?? null;
    await prisma.country.upsert({
      where: { code },
      create: { code, name, defaultTimezone },
      update: { name, defaultTimezone },
    });
  }

  for (const city of CITIES) {
    const country = await prisma.country.findUniqueOrThrow({ where: { code: city.country } });
    const slug = slugify(city.name);
    const data = {
      name: city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone,
      status: 'approved' as const,
    };
    await prisma.city.upsert({
      where: { countryId_slug: { countryId: country.id, slug } },
      create: { countryId: country.id, slug, ...data },
      update: data,
    });
  }

  for (const [index, category] of CATEGORIES.entries()) {
    const data = { name: category.name, kind: category.kind, icon: category.icon, color: category.color, sortOrder: index };
    await prisma.category.upsert({ where: { slug: category.slug }, create: { slug: category.slug, ...data }, update: data });
  }

  const { code, ...plan } = MONTHLY_PLAN;
  await prisma.subscriptionPlan.upsert({ where: { code }, create: { code, ...plan }, update: plan });

  if (!log) return;
  console.info(
    `[seed] reference data: ${COUNTRY_CODES.length} countries, ${CITIES.length} cities, ${CATEGORIES.length} categories, plan "${code}"`,
  );
}
