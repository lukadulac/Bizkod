import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const DAYS_AHEAD = 28;
const TIMES = Array.from({ length: 31 }, (_, i) => 7 * 60 + i * 30); // 07:00 … 22:00 every 30 min

export interface DayTimes {
  /** Local calendar date, YYYY-MM-DD. */
  day: string;
  /** Chosen start times, in minutes after local midnight, ascending. */
  minutes: number[];
}

function localDay(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Picks one day and any number of start times on it for new Slots, with chips (works the same on
 * iOS, Android and web; no native date picker). Tap a time to add it, tap again to drop it.
 * Times are in the device's time zone, which for a Guide is their own city.
 */
export function SlotTimePicker({
  value,
  onChange,
}: {
  value: DayTimes | null;
  onChange: (v: DayTimes) => void;
}) {
  const { t } = useTranslation();
  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      return {
        key: localDay(date),
        weekday: new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date),
        day: date.getDate(),
        month: new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date),
      };
    });
  }, []);
  const now = new Date();
  const todayKey = localDay(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const selectedDay = value?.day ?? days[0]?.key ?? todayKey;

  return (
    <View className="gap-3">
      <Label>{t('slots.day')}</Label>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        {days.map((d) => {
          const active = d.key === selectedDay;
          return (
            <Pressable
              key={d.key}
              role="radio"
              aria-checked={active}
              accessibilityLabel={`${d.weekday} ${d.day} ${d.month}`}
              // Changing the day keeps the chosen times (except ones already past today).
              onPress={() =>
                onChange({
                  day: d.key,
                  minutes: (value?.minutes ?? []).filter(
                    (m) => d.key !== todayKey || m > nowMinutes,
                  ),
                })
              }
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
                {d.weekday}
              </Text>
              <Text
                className={cn(
                  'font-display text-[22px]',
                  active ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {d.day}
              </Text>
              <Text
                className={cn(
                  'text-[12px]',
                  active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                )}
              >
                {d.month}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Label>{t('slots.startTimes')}</Label>
      <View className="flex-row flex-wrap gap-2">
        {TIMES.map((minutes) => {
          const past = selectedDay === todayKey && minutes <= nowMinutes;
          const active = value?.day === selectedDay && value.minutes.includes(minutes);
          const label = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
          return (
            <Pressable
              key={minutes}
              role="checkbox"
              aria-checked={active}
              disabled={past}
              onPress={() => {
                const current = value?.day === selectedDay ? value.minutes : [];
                onChange({
                  day: selectedDay,
                  minutes: active
                    ? current.filter((m) => m !== minutes)
                    : [...current, minutes].sort((a, b) => a - b),
                });
              }}
              className={cn(
                'h-10 w-[72px] items-center justify-center rounded-tile border',
                active ? 'border-primary bg-primary' : 'border-border bg-card',
                past && 'opacity-35',
              )}
            >
              <Text
                className={cn(
                  'font-sans-semibold text-[14px]',
                  active ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** One chosen local day and time as an ISO instant. */
export function dayTimeToIso(day: string, minutes: number) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(
    y ?? 1970,
    (m ?? 1) - 1,
    d ?? 1,
    Math.floor(minutes / 60),
    minutes % 60,
  ).toISOString();
}
