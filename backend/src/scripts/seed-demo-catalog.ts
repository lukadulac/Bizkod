// Demo catalogue (not for production): more Hosts and Tourists, and fourteen more active Services
// so the map, search and the AI assistant have something to show in Spain and Serbia. Together
// with the Tapas night in seed.ts that makes fifteen. Fixed ids keep re-runs idempotent.
import type { Config } from '../config/env.js';
import type { Role } from '../generated/prisma/enums.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { slugify } from '../lib/slug.js';
import { MONTHLY_PLAN } from './seed-data.js';
import type { DemoPhotos } from './seed-demo-photos.js';

type UpsertUser = (user: { email: string; password: string; role: Role; firstName: string; lastName: string }) => Promise<string>;

const HOUR_MS = 60 * 60 * 1000;
const SLOT_DAYS = 7;

/** `d1000000-…` ids: kind (2 hex digits), item and sub-item, so every row has a stable id. */
const id = (kind: number, item: number, sub = 0) =>
  `d1000000-0000-4000-8000-${kind.toString(16).padStart(2, '0')}${String(item).padStart(4, '0')}${String(sub).padStart(6, '0')}`;
const KIND = { card: 1, service: 2, subscription: 3, payment: 4, slot: 5, pastSlot: 6, booking: 7, review: 8 };

type Person = {
  /** Fixed number for this row's ids: never reuse or renumber, so re-runs update the same rows. */
  no: number;
  /** Login `<key>@demo.local`; profile photo `seed-images/avatars/<key>.jpg`. */
  key: string;
  firstName: string;
  lastName: string;
  country: string;
  languages: string[];
  phone: string;
  bio: string;
};

const HOSTS: (Person & { hasWhatsapp: boolean; hasViber: boolean; contactHours: string })[] = [
  { no: 0, key: 'jelena', firstName: 'Jelena', lastName: 'Petrović', country: 'RS', languages: ['sr', 'en', 'ru'], phone: '+381641112233', hasWhatsapp: true, hasViber: true, contactHours: '9-21 every day', bio: 'Belgrade born and raised. Architect by day, kafana regular by night.' },
  { no: 1, key: 'stefan', firstName: 'Stefan', lastName: 'Jovanović', country: 'RS', languages: ['sr', 'en', 'de'], phone: '+381652223344', hasWhatsapp: false, hasViber: true, contactHours: '10-20, weekdays', bio: 'Cyclist and wine lover from Novi Sad. I know every path on Fruška Gora.' },
  { no: 2, key: 'milica', firstName: 'Milica', lastName: 'Stojanović', country: 'RS', languages: ['sr', 'en'], phone: '+381633334455', hasWhatsapp: true, hasViber: true, contactHours: '8-20 every day', bio: 'History teacher in Niš. Ask me anything about the fortress, and about the best burek in town.' },
  { no: 3, key: 'nikola', firstName: 'Nikola', lastName: 'Kovač', country: 'RS', languages: ['sr', 'hu', 'en'], phone: '+381644445566', hasWhatsapp: true, hasViber: false, contactHours: '9-18, Monday to Saturday', bio: 'Photographer from Subotica, in love with its Art Nouveau facades.' },
  { no: 4, key: 'ivana', firstName: 'Ivana', lastName: 'Ilić', country: 'RS', languages: ['sr', 'en', 'it'], phone: '+381605556677', hasWhatsapp: false, hasViber: true, contactHours: '10-19 every day', bio: 'I cook the way my grandmother in Šumadija taught me, and I love having guests at my table.' },
  { no: 9, key: 'aleksa', firstName: 'Aleksa', lastName: 'Popović', country: 'RS', languages: ['sr', 'en', 'es'], phone: '+381667778899', hasWhatsapp: true, hasViber: true, contactHours: '12-24 every day', bio: 'Graphic designer from Zemun. I show friends the Belgrade I grew up in: murals, river bars and the old town on the hill.' },
  { no: 5, key: 'lucia', firstName: 'Lucía', lastName: 'García', country: 'ES', languages: ['es', 'en', 'fr'], phone: '+34611222333', hasWhatsapp: true, hasViber: false, contactHours: '11-23 every day', bio: 'Dancer in Madrid, family in Valencia. Flamenco on weekdays, paella on Sundays.' },
];

const TOURISTS: Person[] = [
  { no: 6, key: 'emma', firstName: 'Emma', lastName: 'Wilson', country: 'GB', languages: ['en'], phone: '+447700900123', bio: 'Slow traveller, always looking for the place locals actually eat.' },
  { no: 7, key: 'luca', firstName: 'Luca', lastName: 'Rossi', country: 'IT', languages: ['it', 'en'], phone: '+393471234567', bio: 'Cycling and wine, in that order.' },
  { no: 8, key: 'sofia', firstName: 'Sofia', lastName: 'Novak', country: 'SI', languages: ['sl', 'en', 'de'], phone: '+38640123456', bio: 'Architecture student on a Balkan rail trip.' },
];

type DemoService = {
  /** Fixed number for this row's ids: never reuse or renumber. */
  no: number;
  host: string;
  country: string;
  city: string;
  title: string;
  description: string;
  price: number;
  minutes: number;
  maxGuests: number;
  meetingPoint: string;
  latitude: number;
  longitude: number;
  categories: string[];
  /** File names in `seed-images/services`, without `.jpg`; the first is the cover. */
  photos: string[];
  /** Daily start, UTC hour. A Host's services never overlap. */
  startHourUtc: number;
  /** A past meeting reviewed by this Tourist, so the card shows a rating. */
  reviewedBy?: { tourist: string; rating: number; comment: string };
};

const SERVICES: DemoService[] = [
  { no: 0, host: 'jelena', country: 'RS', city: 'Belgrade', title: 'Rakija tasting and kafana evening in Skadarlija', description: 'Five rakijas from small family distilleries, then dinner in an old kafana with live starogradska music. I explain what you drink and what the songs are about.', price: 3000, minutes: 180, maxGuests: 6, meetingPoint: 'Skadarlija fountain, at the top of the street', latitude: 44.8178, longitude: 20.4636, categories: ['food-drink', 'nightlife', 'solo-friendly'], photos: ['skadarlija-1', 'skadarlija-2', 'skadarlija-3'], startHourUtc: 17, reviewedBy: { tourist: 'emma', rating: 5, comment: 'Jelena made the whole evening. The plum rakija and the band were unforgettable.' } },
  { no: 1, host: 'jelena', country: 'RS', city: 'Belgrade', title: 'Sunset walk along the Kalemegdan fortress', description: 'Two thousand years of Belgrade in two hours: Roman walls, Ottoman gates, and the best view of the Sava meeting the Danube at sunset.', price: 1500, minutes: 120, maxGuests: 8, meetingPoint: 'Knez Mihailova street, by the Kalemegdan entrance', latitude: 44.8231, longitude: 20.4505, categories: ['culture-history', 'photo-walk', 'family-friendly'], photos: ['kalemegdan-1', 'kalemegdan-2'], startHourUtc: 13 },
  { no: 2, host: 'stefan', country: 'RS', city: 'Novi Sad', title: 'Petrovaradin fortress and the old town by bike', description: 'An easy ride over the Danube to the fortress and its underground galleries, then back through the old town for coffee. Bikes and helmets included.', price: 2500, minutes: 180, maxGuests: 5, meetingPoint: 'Liberty Square, under the clock of the City Hall', latitude: 45.2551, longitude: 19.8452, categories: ['adrenaline-outdoors', 'culture-history'], photos: ['petrovaradin-1', 'petrovaradin-2', 'petrovaradin-3'], startHourUtc: 8, reviewedBy: { tourist: 'luca', rating: 5, comment: 'Great pace, great stories, and the galleries under the fortress are a must.' } },
  { no: 3, host: 'stefan', country: 'RS', city: 'Novi Sad', title: 'Fruška Gora wine afternoon', description: 'Two family wineries in Sremski Karlovci, local cheese and kulen, and a short walk through the vineyards. I drive, you taste.', price: 4500, minutes: 240, maxGuests: 4, meetingPoint: 'Hotel Park entrance, Novi Sad', latitude: 45.2028, longitude: 19.9349, categories: ['food-drink', 'nature'], photos: ['fruska-gora-1', 'fruska-gora-2', 'fruska-gora-3'], startHourUtc: 12 },
  { no: 4, host: 'milica', country: 'RS', city: 'Niš', title: 'Burek breakfast and the Niš fortress', description: 'Start like a local with burek and yoghurt, then walk the fortress and the Roman remains while I tell you how Constantine the Great was born here.', price: 1800, minutes: 150, maxGuests: 6, meetingPoint: 'Stambol gate of the Niš fortress', latitude: 43.3247, longitude: 21.8956, categories: ['food-drink', 'culture-history', 'family-friendly'], photos: ['nis-fortress-1', 'nis-fortress-2', 'nis-fortress-3'], startHourUtc: 7 },
  { no: 5, host: 'nikola', country: 'RS', city: 'Subotica', title: 'Art Nouveau architecture walk in Subotica', description: 'The City Hall, the Raichle Palace and the synagogue: the most colourful Art Nouveau in the region, with the best spots to photograph each building.', price: 2000, minutes: 120, maxGuests: 8, meetingPoint: 'Main entrance of the City Hall', latitude: 46.1001, longitude: 19.6650, categories: ['culture-history', 'photo-walk', 'wheelchair-accessible'], photos: ['subotica-1', 'subotica-2', 'subotica-3'], startHourUtc: 10, reviewedBy: { tourist: 'sofia', rating: 4, comment: 'Beautiful buildings and Nikola knows the best angles. Wish it was longer!' } },
  { no: 6, host: 'ivana', country: 'RS', city: 'Kragujevac', title: 'Home-cooked Šumadija lunch', description: 'Cook and eat a Sunday-style Serbian lunch in my home: proja, sarma and a plum cake, with homemade juice and stories from the region.', price: 3500, minutes: 180, maxGuests: 6, meetingPoint: 'In front of the Prince Miloš statue, I walk you to my home', latitude: 44.0142, longitude: 20.9110, categories: ['home-visit', 'food-drink', 'family-friendly'], photos: ['sumadija-lunch-1', 'sumadija-lunch-2'], startHourUtc: 11 },
  { no: 9, host: 'aleksa', country: 'RS', city: 'Belgrade', title: 'Street art and craft beer in Savamala', description: 'The murals of Savamala and Dorćol and the stories of the artists behind them, ending in two small craft breweries by the river.', price: 2200, minutes: 180, maxGuests: 8, meetingPoint: 'Brankov bridge, Savamala side, by the steps', latitude: 44.8133, longitude: 20.4517, categories: ['art-crafts', 'nightlife', 'solo-friendly'], photos: ['savamala-1', 'savamala-2', 'savamala-3'], startHourUtc: 17 },
  { no: 10, host: 'aleksa', country: 'RS', city: 'Belgrade', title: 'Zemun riverside and the Gardoš tower', description: 'Cobbled streets of old Zemun, the view from the Gardoš tower over both rivers, and a fish lunch on the Danube quay.', price: 2800, minutes: 150, maxGuests: 6, meetingPoint: 'Zemun market, main entrance', latitude: 44.8483, longitude: 20.4096, categories: ['culture-history', 'photo-walk', 'food-drink'], photos: ['zemun-1', 'zemun-2'], startHourUtc: 10 },
  { no: 11, host: 'milica', country: 'RS', city: 'Niš', title: 'Skull Tower and the old bazaar of Niš', description: 'The story of the 1809 uprising at Ćele kula, then the lanes of Kopitareva street for strong Turkish coffee and baklava.', price: 1500, minutes: 120, maxGuests: 8, meetingPoint: 'Ćele kula visitor centre', latitude: 43.3121, longitude: 21.9236, categories: ['culture-history', 'hidden-gems'], photos: ['skull-tower-1', 'skull-tower-2', 'skull-tower-3'], startHourUtc: 12 },
  { no: 12, host: 'ivana', country: 'RS', city: 'Kragujevac', title: 'Oplenac church and Topola wine cellars', description: 'A morning trip to the mosaics of the Oplenac royal church and two family wine cellars in Topola, with a farmer\'s breakfast on the way.', price: 4200, minutes: 240, maxGuests: 4, meetingPoint: 'Kragujevac bus station, I pick you up by car', latitude: 44.2547, longitude: 20.6921, categories: ['culture-history', 'food-drink', 'nature'], photos: ['oplenac-1', 'oplenac-2', 'oplenac-3'], startHourUtc: 6 },
  { no: 13, host: 'nikola', country: 'RS', city: 'Subotica', title: 'Palić lake sunset and fish paprikash', description: 'A walk along Lake Palić past its Art Nouveau villas at sunset, then fish paprikash cooked in a kettle the Vojvodina way.', price: 3200, minutes: 180, maxGuests: 6, meetingPoint: 'Palić Water Tower', latitude: 46.1003, longitude: 19.7647, categories: ['nature', 'food-drink', 'family-friendly'], photos: ['palic-1', 'palic-2', 'palic-3'], startHourUtc: 14, reviewedBy: { tourist: 'sofia', rating: 5, comment: 'The sunset over the lake and that paprikash! Nikola is a wonderful host.' } },
  { no: 7, host: 'lucia', country: 'ES', city: 'Madrid', title: 'Flamenco night in Lavapiés', description: 'A small tablao where the dancers come after their shows, a short intro to the rhythms so you know when to clap, and tapas between sets.', price: 4000, minutes: 150, maxGuests: 6, meetingPoint: 'Plaza de Lavapiés, by the metro exit', latitude: 40.4088, longitude: -3.7008, categories: ['nightlife', 'art-crafts', 'solo-friendly'], photos: ['flamenco-1', 'flamenco-2', 'flamenco-3'], startHourUtc: 20 },
  { no: 8, host: 'lucia', country: 'ES', city: 'Valencia', title: 'Paella cooking at a family home by the sea', description: 'Market shopping in Cabanyal, then we cook a real Valencian paella over a wood fire at my family home, a short walk from the beach.', price: 5500, minutes: 240, maxGuests: 6, meetingPoint: 'Cabanyal market entrance', latitude: 39.4697, longitude: -0.3289, categories: ['home-visit', 'food-drink', 'family-friendly'], photos: ['paella-1', 'paella-2', 'paella-3'], startHourUtc: 9 },
];

export async function seedDemoCatalog(prisma: PrismaClient, config: Config, upsertUser: UpsertUser, password: string, photos: DemoPhotos) {
  const now = new Date();
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: MONTHLY_PLAN.code } });
  const countryId = async (code: string) => (await prisma.country.findUniqueOrThrow({ where: { code } })).id;

  // People: a profile with a phone for everyone (Tourists must have one), a demo card each.
  const userIds = new Map<string, string>();
  const cardIds = new Map<string, string>();
  const people = [...HOSTS.map((p) => ({ ...p, role: 'guide' as const })), ...TOURISTS.map((p) => ({ ...p, role: 'tourist' as const }))];
  for (const person of people) {
    const index = person.no;
    const userId = await upsertUser({ email: `${person.key}@demo.local`, password, role: person.role, firstName: person.firstName, lastName: person.lastName });
    userIds.set(person.key, userId);
    const profile = {
      bio: person.bio,
      homeCountryId: await countryId(person.country),
      languages: person.languages,
      phone: person.phone,
      ...('hasWhatsapp' in person && { hasWhatsapp: person.hasWhatsapp, hasViber: person.hasViber, contactHours: person.contactHours }),
    };
    await prisma.profile.upsert({ where: { userId }, create: { userId, ...profile }, update: profile });
    await photos.avatar(userId, person.key);

    const cardId = id(KIND.card, index);
    cardIds.set(person.key, cardId);
    await prisma.paymentMethod.upsert({
      where: { id: cardId },
      create: { id: cardId, userId, providerPaymentMethodId: `pm_demo_seed_${person.key}`, brand: index % 2 ? 'mastercard' : 'visa', last4: index % 2 ? '4444' : '4242', expMonth: 12, expYear: 2030, isDefault: true },
      update: {},
    });
  }

  const periodEnd = new Date(now);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + plan.intervalMonths);

  for (const s of SERVICES) {
    const index = s.no;
    const guideId = userIds.get(s.host)!;
    const city = await prisma.city.findUniqueOrThrow({ where: { countryId_slug: { countryId: await countryId(s.country), slug: slugify(s.city) } } });
    const categories = await prisma.category.findMany({ where: { slug: { in: s.categories } } });
    const serviceId = id(KIND.service, index);

    await prisma.service.upsert({
      where: { id: serviceId },
      create: {
        id: serviceId,
        guideId,
        cityId: city.id,
        title: s.title,
        description: s.description,
        priceAmount: s.price,
        durationMinutes: s.minutes,
        maxGuests: s.maxGuests,
        meetingPoint: s.meetingPoint,
        latitude: s.latitude,
        longitude: s.longitude,
        status: 'active',
        publishedAt: now,
        categories: { create: categories.map((category) => ({ categoryId: category.id })) },
      },
      update: {},
    });
    await photos.servicePhotos(serviceId, guideId, s.photos);

    // Paid monthly subscription through the demo provider, like a published Service has.
    await prisma.serviceSubscription.upsert({
      where: { id: id(KIND.subscription, index) },
      create: {
        id: id(KIND.subscription, index),
        serviceId,
        planId: plan.id,
        paymentMethodId: cardIds.get(s.host)!,
        priceAmount: plan.priceAmount,
        currency: plan.currency,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        nextChargeAt: periodEnd,
        payments: {
          create: {
            id: id(KIND.payment, index),
            payerId: guideId,
            purpose: 'subscription',
            paymentMethodId: cardIds.get(s.host)!,
            amount: plan.priceAmount,
            currency: plan.currency,
            status: 'succeeded',
            providerPaymentId: `pay_demo_seed_catalog_${index}`,
            idempotencyKey: `seed-catalog-subscription-${index}`,
            periodStart: now,
            periodEnd,
            succeededAt: now,
          },
        },
      },
      update: {},
    });

    // One slot a day for the next week, moved forward on every run (last first, so they never overlap on the way).
    for (let day = SLOT_DAYS - 1; day >= 0; day--) {
      const startsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + day + 1, s.startHourUtc));
      const endsAt = new Date(startsAt.getTime() + s.minutes * 60_000);
      const slotId = id(KIND.slot, index, day);
      await prisma.serviceSlot.upsert({ where: { id: slotId }, create: { id: slotId, serviceId, guideId, startsAt, endsAt }, update: { startsAt, endsAt } });
    }

    if (s.reviewedBy) await seedReviewedMeeting(prisma, config, { index, service: s, serviceId, guideId, now, touristId: userIds.get(s.reviewedBy.tourist)!, touristCard: cardIds.get(s.reviewedBy.tourist)!, touristPhone: TOURISTS.find((t) => t.key === s.reviewedBy!.tourist)!.phone });
  }

  console.info(`[seed] demo catalogue: ${HOSTS.length} hosts, ${TOURISTS.length} tourists, ${SERVICES.length} more active services, with photos`);
}

/** A meeting five days ago, paid and completed, reviewed by both sides; ratings counted once. */
async function seedReviewedMeeting(
  prisma: PrismaClient,
  config: Config,
  m: { index: number; service: DemoService; serviceId: string; guideId: string; now: Date; touristId: string; touristCard: string; touristPhone: string },
) {
  const bookingId = id(KIND.booking, m.index);
  if (await prisma.booking.findUnique({ where: { id: bookingId } })) return;

  const startsAt = new Date(Date.UTC(m.now.getUTCFullYear(), m.now.getUTCMonth(), m.now.getUTCDate() - 5, m.service.startHourUtc));
  const slotId = id(KIND.pastSlot, m.index);
  await prisma.serviceSlot.upsert({
    where: { id: slotId },
    create: { id: slotId, serviceId: m.serviceId, guideId: m.guideId, startsAt, endsAt: new Date(startsAt.getTime() + m.service.minutes * 60_000) },
    update: {},
  });

  const reservedAt = new Date(startsAt.getTime() - 48 * HOUR_MS);
  const totalAmount = m.service.price; // one price per booking, any number of guests
  const review = m.service.reviewedBy!;
  await prisma.$transaction([
    prisma.booking.create({
      data: {
        id: bookingId,
        serviceId: m.serviceId,
        slotId,
        touristId: m.touristId,
        guideId: m.guideId,
        paymentMethodId: m.touristCard,
        guestsCount: 2,
        unitPriceAmount: m.service.price,
        totalAmount,
        commissionBps: config.commissionBps,
        platformFeeAmount: Math.floor((totalAmount * config.commissionBps) / 10_000 + 0.5),
        currency: 'EUR',
        touristPhone: m.touristPhone,
        status: 'completed',
        respondBy: new Date(reservedAt.getTime() + config.bookingRespondHours * HOUR_MS),
        acceptedAt: reservedAt,
        paidAt: reservedAt,
        completedAt: new Date(startsAt.getTime() + m.service.minutes * 60_000),
        createdAt: reservedAt,
        payments: {
          create: {
            payerId: m.touristId,
            purpose: 'booking',
            paymentMethodId: m.touristCard,
            amount: totalAmount,
            currency: 'EUR',
            status: 'succeeded',
            providerPaymentId: `pay_demo_seed_catalog_booking_${m.index}`,
            idempotencyKey: `seed-catalog-booking-${m.index}`,
            succeededAt: reservedAt,
          },
        },
      },
    }),
    prisma.review.create({
      data: { id: id(KIND.review, m.index, 1), bookingId, serviceId: m.serviceId, authorId: m.touristId, subjectId: m.guideId, direction: 'tourist_to_guide', rating: review.rating, comment: review.comment, publishedAt: m.now },
    }),
    prisma.review.create({
      data: { id: id(KIND.review, m.index, 2), bookingId, serviceId: m.serviceId, authorId: m.guideId, subjectId: m.touristId, direction: 'guide_to_tourist', rating: 5, comment: 'A lovely guest. Welcome back any time.', publishedAt: m.now },
    }),
    prisma.profile.update({ where: { userId: m.guideId }, data: { ratingSum: { increment: review.rating }, ratingCount: { increment: 1 } } }),
    prisma.profile.update({ where: { userId: m.touristId }, data: { ratingSum: { increment: 5 }, ratingCount: { increment: 1 } } }),
    prisma.service.update({ where: { id: m.serviceId }, data: { ratingSum: { increment: review.rating }, ratingCount: { increment: 1 } } }),
  ]);
}
