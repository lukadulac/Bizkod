import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import type { Slot } from '@/api/marketplace-types';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const opts = (timeZone: string | null) => (timeZone ? { timeZone } : {});

/** "2026-12-19": the Slot's calendar date in the city's time zone. */
function dayKey(iso: string, timeZone: string | null) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...opts(timeZone),
  }).format(new Date(iso));
}

function dayParts(iso: string, timeZone: string | null) {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...options, ...opts(timeZone) }).format(new Date(iso));
  return {
    weekday: part({ weekday: 'short' }),
    day: part({ day: 'numeric' }),
    month: part({ month: 'short' }),
  };
}

/** Free Slots grouped by local date, in time order (the API returns them sorted). */
function groupByDay(slots: Slot[], timeZone: string | null) {
  const days = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = dayKey(slot.startsAt, timeZone);
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  return [...days.entries()].map(([key, daySlots]) => ({ key, slots: daySlots }));
}

/**
 * Pick a date, then one of that day's free times. Only days with a free Slot are shown, in the
 * city's time zone. With no Slot chosen yet, the first day is open.
 */
export function FreeSlotPicker({
  slots,
  timeZone,
  value,
  onChange,
}: {
  slots: Slot[];
  timeZone: string | null;
  value: string | null;
  onChange: (slotId: string) => void;
}) {
  const { t } = useTranslation();
  const days = groupByDay(slots, timeZone);
  const chosen = slots.find((s) => s.id === value);
  const openDay = chosen ? dayKey(chosen.startsAt, timeZone) : days[0]?.key;
  const times = days.find((d) => d.key === openDay)?.slots ?? [];

  return (
    <View className="gap-3">
      <Label>{t('reserve.date')}</Label>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        {days.map((d) => {
          const active = d.key === openDay;
          const { weekday, day, month } = dayParts(d.slots[0]!.startsAt, timeZone);
          return (
            <Pressable
              key={d.key}
              role="radio"
              aria-checked={active}
              accessibilityLabel={`${weekday} ${day} ${month}`}
              // Opening a day picks its first time, so a Slot is always chosen.
              onPress={() => onChange(d.slots[0]!.id)}
              className={cn(
                'h-[84px] w-16 items-center justify-center gap-0.5 rounded-2xl border',
                active ? 'border-primary bg-primary' : 'border-border bg-card',
              )}
            >
              <Text
                className={cn(
                  'text-[12px]',
                  active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                )}
              >
                {weekday}
              </Text>
              <Text
                className={cn(
                  'font-display text-[22px]',
                  active ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {day}
              </Text>
              <Text
                className={cn(
                  'text-[12px]',
                  active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                )}
              >
                {month}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Label>{t('reserve.time')}</Label>
      <View className="flex-row flex-wrap gap-2">
        {times.map((slot) => {
          const active = slot.id === value;
          return (
            <Pressable
              key={slot.id}
              role="radio"
              aria-checked={active}
              onPress={() => onChange(slot.id)}
              className={cn(
                'h-10 min-w-[72px] items-center justify-center rounded-tile border px-3',
                active ? 'border-primary bg-primary' : 'border-border bg-card',
              )}
            >
              <Text
                className={cn(
                  'font-sans-semibold text-[14px]',
                  active ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {formatTime(slot.startsAt, timeZone)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
