// Reference data loaded by the seed in every environment (see docs/database.md).
import type { CategoryKind } from '../generated/prisma/enums.js';

/** ISO 3166-1 alpha-2 codes. Names come from Intl.DisplayNames, so only codes are listed. */
export const COUNTRY_CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW ' +
  'BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI ' +
  'FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN ' +
  'IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME ' +
  'MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF ' +
  'PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV ' +
  'SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE ' +
  'YT ZA ZM ZW'
).split(' ');

/**
 * Default IANA time zone for new cities, for countries where one zone covers (almost) everything.
 * For other countries the Admin sets the zone when approving a city.
 */
export const COUNTRY_DEFAULT_TIMEZONES: Record<string, string> = {
  AT: 'Europe/Vienna',
  BA: 'Europe/Sarajevo',
  BE: 'Europe/Brussels',
  BG: 'Europe/Sofia',
  CH: 'Europe/Zurich',
  CZ: 'Europe/Prague',
  DE: 'Europe/Berlin',
  ES: 'Europe/Madrid',
  FR: 'Europe/Paris',
  GB: 'Europe/London',
  GR: 'Europe/Athens',
  HR: 'Europe/Zagreb',
  HU: 'Europe/Budapest',
  IE: 'Europe/Dublin',
  IT: 'Europe/Rome',
  ME: 'Europe/Podgorica',
  MK: 'Europe/Skopje',
  NL: 'Europe/Amsterdam',
  PL: 'Europe/Warsaw',
  PT: 'Europe/Lisbon',
  RO: 'Europe/Bucharest',
  RS: 'Europe/Belgrade',
  SI: 'Europe/Ljubljana',
  TH: 'Asia/Bangkok',
  TR: 'Europe/Istanbul',
};

/** Launch cities, seeded as approved. Spain is the first market (docs/research/market/03-best-fit-market.md). */
export const CITIES: { country: string; name: string; latitude: number; longitude: number; timezone: string }[] = [
  { country: 'ES', name: 'Barcelona', latitude: 41.387397, longitude: 2.168568, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Madrid', latitude: 40.416775, longitude: -3.70379, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Valencia', latitude: 39.469907, longitude: -0.376288, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Seville', latitude: 37.389092, longitude: -5.984459, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Málaga', latitude: 36.721274, longitude: -4.421399, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Granada', latitude: 37.177336, longitude: -3.598557, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Bilbao', latitude: 43.263013, longitude: -2.934985, timezone: 'Europe/Madrid' },
  { country: 'ES', name: 'Palma', latitude: 39.569600, longitude: 2.650160, timezone: 'Europe/Madrid' },
  { country: 'RS', name: 'Belgrade', latitude: 44.786568, longitude: 20.448922, timezone: 'Europe/Belgrade' },
  { country: 'RS', name: 'Novi Sad', latitude: 45.267136, longitude: 19.833549, timezone: 'Europe/Belgrade' },
  { country: 'RS', name: 'Niš', latitude: 43.320902, longitude: 21.895759, timezone: 'Europe/Belgrade' },
  { country: 'RS', name: 'Kragujevac', latitude: 44.012794, longitude: 20.911423, timezone: 'Europe/Belgrade' },
  { country: 'RS', name: 'Subotica', latitude: 46.100376, longitude: 19.665060, timezone: 'Europe/Belgrade' },
];

/** `icon` is a Lucide icon name; `color` tints the app's chips and map markers. */
export const CATEGORIES: { slug: string; name: string; kind: CategoryKind; icon: string; color: string }[] = [
  // Themes: what you do.
  { slug: 'food-drink', name: 'Food & drink', kind: 'theme', icon: 'utensils', color: '#C8553D' },
  { slug: 'nightlife', name: 'Nightlife', kind: 'theme', icon: 'moon', color: '#3F3D7A' },
  { slug: 'culture-history', name: 'Culture & history', kind: 'theme', icon: 'landmark', color: '#A1763B' },
  { slug: 'adrenaline-outdoors', name: 'Adrenaline & outdoors', kind: 'theme', icon: 'mountain', color: '#D9822B' },
  { slug: 'nature', name: 'Nature', kind: 'theme', icon: 'leaf', color: '#4F7A4A' },
  { slug: 'art-crafts', name: 'Art & crafts', kind: 'theme', icon: 'palette', color: '#9C4F96' },
  { slug: 'home-visit', name: 'Home visit', kind: 'theme', icon: 'home', color: '#8E5E3C' },
  { slug: 'sports', name: 'Sports', kind: 'theme', icon: 'trophy', color: '#2F6F8F' },
  { slug: 'photo-walk', name: 'Photo walk', kind: 'theme', icon: 'camera', color: '#5A6B7A' },
  { slug: 'hidden-gems', name: 'Hidden gems', kind: 'theme', icon: 'map-pin', color: '#2E8B87' },
  // Audience tags: who it suits.
  { slug: 'solo-friendly', name: 'Solo-friendly', kind: 'audience', icon: 'user', color: '#5E7FBF' },
  { slug: 'family-friendly', name: 'Family-friendly', kind: 'audience', icon: 'users', color: '#E0A030' },
  { slug: 'wheelchair-accessible', name: 'Wheelchair accessible', kind: 'audience', icon: 'accessibility', color: '#1D4E89' },
  { slug: 'pet-friendly', name: 'Pet-friendly', kind: 'audience', icon: 'paw-print', color: '#7F8B3A' },
];

/** The only plan for now: EUR 9.99 per Service per month. */
export const MONTHLY_PLAN = { code: 'monthly', name: 'Monthly', priceAmount: 999, currency: 'EUR', intervalMonths: 1 };
