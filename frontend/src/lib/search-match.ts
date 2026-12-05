/** Client-side matching for the map search: accent- and case-insensitive, best matches first. */

/** "Málaga" → "malaga". One output character per input character for precomposed letters. */
export function foldText(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** 0 = starts with the query, 1 = a word starts with it, 2 = contains it, null = no match. */
export function matchRank(name: string, query: string): number | null {
  const q = foldText(query.trim());
  if (!q) return null;
  const n = foldText(name);
  if (n.startsWith(q)) return 0;
  if (n.split(/[\s\-&/,.]+/).some((word) => word.startsWith(q))) return 1;
  if (n.includes(q)) return 2;
  return null;
}

/** Items whose label matches, best rank first, then alphabetical. */
export function rankMatches<T>(items: T[], query: string, label: (item: T) => string, limit = 6) {
  return items
    .map((item) => ({ item, rank: matchRank(label(item), query) }))
    .filter((m): m is { item: T; rank: number } => m.rank !== null)
    .sort((a, b) => a.rank - b.rank || label(a.item).localeCompare(label(b.item)))
    .slice(0, limit)
    .map((m) => m.item);
}

/**
 * Splits a label around the first match so the UI can bold it. Returns null when folding changed
 * the length (rare decomposed input), in which case the label is shown without a highlight.
 */
export function splitMatch(name: string, query: string): [string, string, string] | null {
  const q = foldText(query.trim());
  const n = foldText(name);
  if (!q || n.length !== name.length) return null;
  const at = n.indexOf(q);
  if (at < 0) return null;
  return [name.slice(0, at), name.slice(at, at + q.length), name.slice(at + q.length)];
}

/** "ES" → 🇪🇸 (regional indicator symbols). */
export function flagEmoji(countryCode: string) {
  if (!/^[A-Za-z]{2}$/.test(countryCode)) return '';
  return String.fromCodePoint(
    ...countryCode
      .toUpperCase()
      .split('')
      .map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}
