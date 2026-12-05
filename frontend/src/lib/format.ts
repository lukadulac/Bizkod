// Display helpers. Money comes from the API as integer cents plus a currency code; times as ISO
// strings in UTC, shown in the City's time zone when we know it.

import i18n from '@/i18n';

export function formatMoney(cents: number, currency = 'EUR') {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Euros typed by a user ("35" or "35.50") → cents, or null if it isn't a valid amount. */
export function parseMoney(input: string): number | null {
  const normalized = input.replace(',', '.').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

const opts = (timeZone?: string | null) => (timeZone ? { timeZone } : {});

export function formatDate(iso: string, timeZone?: string | null) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...opts(timeZone),
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone?: string | null) {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...opts(timeZone),
  }).format(new Date(iso));
}

/** "Sat 19 Dec · 18:00–21:00" */
export function formatSlot(startsAt: string, endsAt: string, timeZone?: string | null) {
  return `${formatDate(startsAt, timeZone)} · ${formatTime(startsAt, timeZone)}–${formatTime(endsAt, timeZone)}`;
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * "in 5 hours", "2 days ago" for deadlines such as respondBy. Built from i18n strings: Hermes on
 * iOS has no Intl.RelativeTimeFormat.
 */
export function formatRelative(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const [unit, size] =
    abs < 3_600_000
      ? (['minute', 60_000] as const)
      : abs < 86_400_000
        ? (['hour', 3_600_000] as const)
        : (['day', 86_400_000] as const);
  const count = Math.round(abs / size);
  if (count === 0) return i18n.t('time.now');
  const amount = i18n.t(`time.${unit}`, { count });
  return i18n.t(diff > 0 ? 'time.future' : 'time.past', { amount });
}
