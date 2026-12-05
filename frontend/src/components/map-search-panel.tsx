import { X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Keyboard, Pressable, View } from 'react-native';

import type { Category } from '@/api/marketplace-types';
import { CategoryCombo } from '@/components/category-combo';
import { Frost } from '@/components/frost';
import { PlaceCombo, type CountryGroup, type PickedPlace } from '@/components/place-combo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { categoryColor, categoryIcon } from '@/lib/category-icons';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

export type { CountryGroup, PickedPlace } from '@/components/place-combo';

type MapSearchPanelProps = {
  open: boolean;
  /** Open with the category picker already expanded (the map's "Categories" button). */
  openCategories?: boolean;
  /** Distance from the top of the screen (below the status bar). */
  top: number;
  onClose: () => void;
  countries: CountryGroup[];
  place: PickedPlace | null;
  /** Shown in the empty combo box: the City the map is over, if any. */
  placeholderCity: string | null;
  /** Categories of the experiences around the picked place. */
  categories: Category[];
  selectedCategoryIds: string[];
  resultCount: number;
  onPickPlace: (place: PickedPlace) => void;
  onClearPlace: () => void;
  onToggleCategory: (category: Category) => void;
  onClearCategories: () => void;
  onUseMyLocation: () => void;
};

/**
 * Search card that drops down from the top and floats over the map. A combo box picks a City or a
 * Country (type to filter, or open it to browse countries with their cities); a dropdown below it
 * turns the categories of the experiences there on and off.
 */
export function MapSearchPanel({
  open,
  openCategories = false,
  top,
  onClose,
  countries,
  place,
  placeholderCity,
  categories,
  selectedCategoryIds,
  resultCount,
  onPickPlace,
  onClearPlace,
  onToggleCategory,
  onClearCategories,
  onUseMyLocation,
}: MapSearchPanelProps) {
  const { t } = useTranslation();
  // While a dropdown is open, the rest of the card steps aside for its list.
  const [listOpen, setListOpen] = useState<'place' | 'categories' | null>(null);
  // Stay mounted while the closing animation runs.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: open ? 220 : 160,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
  }, [open, progress]);

  if (!mounted) return null;

  const close = () => {
    Keyboard.dismiss();
    setListOpen(null);
    onClose();
  };

  return (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: progress,
        }}
      >
        <Pressable
          accessibilityLabel={t('map.closeSearch')}
          onPress={close}
          className="flex-1 bg-ink/50"
        />
      </Animated.View>

      <Animated.View
        style={{
          position: 'absolute',
          top,
          left: 12,
          right: 12,
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }),
            },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
          ],
        }}
      >
        <View className="gap-4 overflow-hidden rounded-[26px] border border-glass-edge p-4">
          <Frost intensity={60} className="bg-glass" />
          <View className="flex-row items-center">
            <Text className="flex-1 font-display text-[20px]">{t('map.searchTitle')}</Text>
            <Pressable
              role="button"
              accessibilityLabel={t('map.closeSearch')}
              onPress={close}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-70"
            >
              <Icon as={X} size={18} className="text-muted-foreground" />
            </Pressable>
          </View>

          {listOpen === 'categories' ? null : (
            <PlaceCombo
              countries={countries}
              place={place}
              label={t('map.placeLabel')}
              placeholder={placeholderCity ?? t('map.placePlaceholder')}
              onPick={onPickPlace}
              onClear={onClearPlace}
              onUseMyLocation={onUseMyLocation}
              onOpenChange={(o) => setListOpen(o ? 'place' : null)}
            />
          )}

          {listOpen === 'place' ? null : (
            <>
              <View className="gap-2">
                {categories.length ? (
                  <CategoryCombo
                    categories={categories}
                    selectedIds={selectedCategoryIds}
                    onToggle={onToggleCategory}
                    label={t('map.categories')}
                    placeholder={t('map.categoriesHint')}
                    defaultOpen={openCategories}
                    onOpenChange={(o) => setListOpen(o ? 'categories' : null)}
                  />
                ) : (
                  <Text className="text-[14px] text-muted-foreground">{t('map.noCategories')}</Text>
                )}
                {selectedCategoryIds.length ? (
                  <Pressable
                    role="button"
                    onPress={onClearCategories}
                    hitSlop={8}
                    className="self-end"
                  >
                    <Text className="font-sans-semibold text-[13px] text-sage">
                      {t('map.clear')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                role="button"
                onPress={close}
                className="h-12 items-center justify-center rounded-button bg-primary active:opacity-90"
              >
                <Text className="font-sans-semibold text-[15px] text-primary-foreground">
                  {t('map.showResults', { count: resultCount })}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </Animated.View>
    </>
  );
}

/** A small round category icon for the row under the map's search bar: filled when picked. */
export function CategoryDot({
  category,
  selected,
  onPress,
}: {
  category: Category;
  selected: boolean;
  onPress: () => void;
}) {
  const color = categoryColor(category);
  return (
    <Pressable
      role="checkbox"
      aria-checked={selected}
      accessibilityLabel={category.name}
      onPress={onPress}
      hitSlop={4}
      className="h-9 w-9 items-center justify-center rounded-full border-2 shadow-sm shadow-black/15 active:opacity-80"
      style={{
        backgroundColor: selected ? color : THEME.card,
        borderColor: selected ? THEME.card : THEME.border,
      }}
    >
      <Icon
        as={categoryIcon(category.icon)}
        size={16}
        color={selected ? '#FFFFFF' : THEME.mutedForeground}
      />
    </Pressable>
  );
}

/** A category chip in its colour: outlined, or filled when selected. */
export function CategoryPill({
  category,
  selected,
  onPress,
  size = 'md',
}: {
  category: Category;
  selected: boolean;
  onPress: () => void;
  size?: 'sm' | 'md';
}) {
  const color = categoryColor(category);
  const icon: LucideIcon = categoryIcon(category.icon);
  return (
    <Pressable
      role="button"
      aria-pressed={selected}
      onPress={onPress}
      className={cn(
        'flex-row items-center gap-1.5 rounded-full border active:opacity-80',
        size === 'sm' ? 'h-9 px-3' : 'h-10 px-3.5',
        !selected && 'border-border bg-card',
      )}
      style={selected ? { backgroundColor: color, borderColor: color } : undefined}
    >
      <Icon as={icon} size={size === 'sm' ? 15 : 16} color={selected ? '#FFFFFF' : color} />
      <Text
        className={cn(
          'font-sans-medium',
          size === 'sm' ? 'text-[13px]' : 'text-[14px]',
          selected ? 'text-white' : 'text-foreground',
        )}
      >
        {category.name}
      </Text>
    </Pressable>
  );
}
