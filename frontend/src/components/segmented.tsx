import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Horizontal pill switcher (Upcoming / Past, status filters). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="tab"
            aria-selected={active}
            onPress={() => onChange(option.value)}
            className={cn(
              'h-10 flex-row items-center gap-2 rounded-tile border px-4',
              active ? 'border-primary bg-primary' : 'border-border bg-card',
            )}
          >
            <Text
              className={cn(
                'font-sans-semibold text-[14px]',
                active ? 'text-primary-foreground' : 'text-foreground',
              )}
            >
              {option.label}
            </Text>
            {option.count ? (
              <View
                className={cn(
                  'min-w-5 items-center rounded-md px-1.5',
                  active ? 'bg-primary-foreground/20' : 'bg-secondary',
                )}
              >
                <Text
                  className={cn(
                    'font-sans-semibold text-[11px]',
                    active ? 'text-primary-foreground' : 'text-foreground',
                  )}
                >
                  {option.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
