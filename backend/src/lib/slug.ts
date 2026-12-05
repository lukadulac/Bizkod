/**
 * Lowercase ASCII slug: "Málaga" -> "malaga", "San Sebastián" -> "san-sebastian".
 * Used for cities.slug, which is unique per country to block duplicate city names.
 */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
