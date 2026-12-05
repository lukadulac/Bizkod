import { Building2, ChevronDown, ChevronUp, LocateFixed, Search, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';

import type { City, CountryRef } from '@/api/marketplace-types';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { flagEmoji, matchRank, splitMatch } from '@/lib/search-match';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

export interface CountryGroup {
  country: CountryRef;
  cities: City[];
}

/** The place picked in the combo box. */
export type PickedPlace = { type: 'city'; city: City } | { type: 'country'; group: CountryGroup };

type Option =
  | { type: 'city'; city: City; label: string; indent: boolean }
  | { type: 'country'; group: CountryGroup; label: string };

/** Cities grouped by country, countries A–Z (the combo box lists them this way). */
export function groupByCountry(cities: City[]): CountryGroup[] {
  const groups = new Map<string, CountryGroup>();
  for (const city of cities) {
    const group = groups.get(city.country.id);
    if (group) group.cities.push(city);
    else groups.set(city.country.id, { country: city.country, cities: [city] });
  }
  return [...groups.values()].sort((a, b) => a.country.name.localeCompare(b.country.name));
}

type PlaceComboProps = {
  countries: CountryGroup[];
  place: PickedPlace | null;
  label: string;
  placeholder: string;
  onPick: (place: PickedPlace) => void;
  /** Shows a clear button while a place is picked. */
  onClear?: () => void;
  /** Adds "Use my location" at the top of the list. */
  onUseMyLocation?: () => void;
  /** Countries are headings only: just a City can be picked (the service form). */
  citiesOnly?: boolean;
  /** Called when the list opens or closes (the map panel hides its other content meanwhile). */
  onOpenChange?: (open: boolean) => void;
  invalid?: boolean;
  /** Extra rows at the end of the list, e.g. "Propose a city". */
  footer?: ReactNode;
};

/**
 * Combo box for a City (or a Country): a field that filters as you type, with a list that opens
 * under it. Browsing lists every country followed by its cities; typing shows the best matches.
 * Used by the map's search panel and the service form.
 */
export function PlaceCombo({
  countries,
  place,
  label,
  placeholder,
  onPick,
  onClear,
  onUseMyLocation,
  citiesOnly = false,
  onOpenChange,
  invalid = false,
  footer,
}: PlaceComboProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [listOpen, setListOpenState] = useState(false);
  const setListOpen = (open: boolean) => {
    setListOpenState(open);
    onOpenChange?.(open);
  };

  const closeList = () => {
    Keyboard.dismiss();
    setListOpen(false);
    setQuery('');
  };
  const pick = (option: Option) => {
    closeList();
    onPick(
      option.type === 'city'
        ? { type: 'city', city: option.city }
        : { type: 'country', group: option.group },
    );
  };

  // Browsing: every country followed by its cities. Typing: the best matches of both kinds.
  const typing = query.trim().length > 0;
  const options: Option[] = typing
    ? [
        ...(citiesOnly
          ? []
          : countries.map((group) => ({
              type: 'country' as const,
              group,
              label: group.country.name,
            }))),
        ...countries.flatMap((group) =>
          group.cities.map((city) => ({
            type: 'city' as const,
            city,
            label: city.name,
            indent: false,
          })),
        ),
      ]
        .map((option) => ({ option, rank: matchRank(option.label, query) }))
        .filter((m): m is { option: Option; rank: number } => m.rank !== null)
        .sort((a, b) => a.rank - b.rank || a.option.label.localeCompare(b.option.label))
        .slice(0, 8)
        .map((m) => m.option)
    : countries.flatMap((group): Option[] => [
        { type: 'country', group, label: group.country.name },
        ...group.cities.map((city) => ({
          type: 'city' as const,
          city,
          label: city.name,
          indent: true,
        })),
      ]);
  const firstPickable = options.find((o) => o.type === 'city' || !citiesOnly);

  const placeLabel = place
    ? place.type === 'city'
      ? `${place.city.name}, ${place.city.country.name}`
      : place.group.country.name
    : '';
  const placeFlag = place
    ? flagEmoji(place.type === 'city' ? place.city.country.code : place.group.country.code)
    : '';

  return (
    <View className="gap-1.5">
      <Text className="font-sans-semibold text-[13px] text-muted-foreground">{label}</Text>
      <View
        className={cn(
          'h-12 flex-row items-center gap-2 rounded-field border bg-background px-3.5',
          listOpen ? 'border-primary' : invalid ? 'border-destructive' : 'border-input',
        )}
      >
        {place && !listOpen ? (
          <Text key="flag" className="text-[18px]">
            {placeFlag}
          </Text>
        ) : (
          <Icon key="search" as={Search} size={18} className="text-sage" />
        )}
        <TextInput
          value={listOpen ? query : placeLabel}
          onChangeText={setQuery}
          onFocus={() => setListOpen(true)}
          onSubmitEditing={() => {
            if (firstPickable) pick(firstPickable);
          }}
          placeholder={placeholder}
          placeholderTextColor={THEME.placeholder}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={label}
          className="h-full flex-1 font-sans text-[16px] text-foreground"
        />
        {/* Separate keys: one button must not turn into the other (NativeWind can't restyle it). */}
        {place && !listOpen && onClear ? (
          <Pressable
            key="clear"
            role="button"
            accessibilityLabel={t('map.clearPlace')}
            onPress={onClear}
            hitSlop={10}
            className="h-6 w-6 items-center justify-center rounded-full bg-muted"
          >
            <Icon as={X} size={14} className="text-muted-foreground" />
          </Pressable>
        ) : (
          <Pressable
            key="toggle"
            role="button"
            accessibilityLabel={t(listOpen ? 'map.hidePlaces' : 'map.showPlaces')}
            onPress={() => (listOpen ? closeList() : setListOpen(true))}
            hitSlop={10}
          >
            <Icon
              as={listOpen ? ChevronUp : ChevronDown}
              size={20}
              className="text-muted-foreground"
            />
          </Pressable>
        )}
      </View>

      {listOpen ? (
        <DropdownList>
          {typing || !onUseMyLocation ? null : (
            <OptionRow
              leading={<Icon as={LocateFixed} size={16} className="text-primary" />}
              title={t('map.useMyLocation')}
              onPress={() => {
                closeList();
                onUseMyLocation();
              }}
            />
          )}
          {options.map((option) =>
            option.type === 'country' ? (
              <OptionRow
                key={`country:${option.group.country.id}`}
                leading={
                  <Text className="text-[18px]">{flagEmoji(option.group.country.code)}</Text>
                }
                title={<Highlighted text={option.label} query={query} bold />}
                meta={t('map.cityCount', { count: option.group.cities.length })}
                onPress={citiesOnly ? undefined : () => pick(option)}
              />
            ) : (
              <OptionRow
                key={`city:${option.city.id}`}
                indent={option.indent}
                leading={<Icon as={Building2} size={16} className="text-sage" />}
                title={<Highlighted text={option.label} query={query} />}
                meta={
                  option.city.status === 'pending'
                    ? t('cityStatus.pending')
                    : option.indent
                      ? undefined
                      : option.city.country.name
                }
                onPress={() => pick(option)}
              />
            ),
          )}
          {typing && options.length === 0 ? (
            <Text className="px-4 py-5 text-center text-[14px] text-muted-foreground">
              {t('map.noPlaces', { query: query.trim() })}
            </Text>
          ) : null}
          {footer}
        </DropdownList>
      ) : null}
    </View>
  );
}

/** The list that opens under a combo box field. */
export function DropdownList({ children }: { children: ReactNode }) {
  return (
    <View className="max-h-[300px] overflow-hidden rounded-field border border-glass-edge bg-glass">
      <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {children}
      </ScrollView>
    </View>
  );
}

/** One row of a dropdown list; without `onPress` it is a heading. */
export function OptionRow({
  leading,
  title,
  meta,
  trailing,
  indent = false,
  disabled = false,
  selected,
  onPress,
}: {
  leading: ReactNode;
  title: ReactNode;
  meta?: string;
  trailing?: ReactNode;
  indent?: boolean;
  disabled?: boolean;
  /** For multi-select lists: announced as a checkbox. */
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      role={onPress ? (selected === undefined ? 'button' : 'checkbox') : undefined}
      aria-checked={selected}
      disabled={!onPress || disabled}
      onPress={onPress}
      className={cn(
        'flex-row items-center gap-3 border-b border-border/60 py-3 pr-4',
        onPress && 'active:bg-muted',
        disabled && 'opacity-40',
        indent ? 'pl-10' : 'pl-4',
      )}
    >
      <View className="w-6 items-center">{leading}</View>
      <View className="flex-1">{typeof title === 'string' ? <Text>{title}</Text> : title}</View>
      {meta ? <Text className="text-[13px] text-muted-foreground">{meta}</Text> : null}
      {trailing}
    </Pressable>
  );
}

/** The label with the part matching the query in bold. */
export function Highlighted({
  text,
  query,
  bold = false,
}: {
  text: string;
  query: string;
  bold?: boolean;
}) {
  const parts = splitMatch(text, query);
  const base = cn('text-[15px]', bold && 'font-sans-semibold');
  if (!parts) return <Text className={base}>{text}</Text>;
  return (
    <Text className={cn(base, 'text-muted-foreground')} numberOfLines={1}>
      {parts[0]}
      <Text className="font-sans-semibold text-[15px] text-foreground">{parts[1]}</Text>
      {parts[2]}
    </Text>
  );
}
