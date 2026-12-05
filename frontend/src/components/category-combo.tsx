import { Check, ChevronDown, ChevronUp, Search } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, TextInput, View } from 'react-native';

import type { Category } from '@/api/marketplace-types';
import { DropdownList, Highlighted, OptionRow } from '@/components/place-combo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { categoryColor, categoryIcon } from '@/lib/category-icons';
import { matchRank } from '@/lib/search-match';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

type CategoryComboProps = {
  /** In display order. */
  categories: Category[];
  selectedIds: string[];
  onToggle: (category: Category) => void;
  label: string;
  placeholder: string;
  /** At most this many can be on; the others are disabled once it is reached. */
  max?: number;
  /** Lists themes and audiences under their own headings (the service form). */
  grouped?: boolean;
  invalid?: boolean;
  /** Opens the list at once (when the dropdown is shown on demand). */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * Dropdown picker for categories: the field shows the ones turned on and filters as you type; the
 * list under it turns categories on and off. Used by the service form and the map's search panel.
 */
export function CategoryCombo({
  categories,
  selectedIds,
  onToggle,
  label,
  placeholder,
  max,
  grouped = false,
  invalid = false,
  defaultOpen = false,
  onOpenChange,
}: CategoryComboProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpenState] = useState(defaultOpen);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
    if (!next) {
      Keyboard.dismiss();
      setQuery('');
    }
  };

  const selected = categories.filter((c) => selectedIds.includes(c.id));
  const full = max !== undefined && selectedIds.length >= max;
  const typing = query.trim().length > 0;
  const matches = typing
    ? categories
        .map((category) => ({ category, rank: matchRank(category.name, query) }))
        .filter((m): m is { category: Category; rank: number } => m.rank !== null)
        .sort((a, b) => a.rank - b.rank)
        .map((m) => m.category)
    : categories;
  const sections = grouped
    ? [
        {
          key: 'theme',
          title: t('categoryPicker.themes'),
          items: matches.filter((c) => c.kind === 'theme'),
        },
        {
          key: 'audience',
          title: t('categoryPicker.audiences'),
          items: matches.filter((c) => c.kind !== 'theme'),
        },
      ].filter((s) => s.items.length)
    : [{ key: 'all', title: null, items: matches }];

  return (
    <View className="gap-1.5">
      <Text className="font-sans-semibold text-[13px] text-muted-foreground">{label}</Text>
      <Pressable
        role="button"
        accessibilityLabel={label}
        onPress={() => setOpen(!open)}
        className={cn(
          'min-h-12 flex-row items-center gap-2 rounded-field border bg-background px-3.5 py-2',
          open ? 'border-primary' : invalid ? 'border-destructive' : 'border-input',
        )}
      >
        {open ? (
          <>
            <Icon as={Search} size={18} className="text-sage" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('categoryPicker.filter')}
              placeholderTextColor={THEME.placeholder}
              autoCorrect={false}
              accessibilityLabel={t('categoryPicker.filter')}
              className="h-8 flex-1 font-sans text-[16px] text-foreground"
            />
          </>
        ) : selected.length ? (
          <View className="flex-1 flex-row flex-wrap gap-1.5">
            {selected.map((c) => (
              <View
                key={c.id}
                className="h-7 flex-row items-center gap-1 rounded-full px-2.5"
                style={{ backgroundColor: categoryColor(c) }}
              >
                <Icon as={categoryIcon(c.icon)} size={13} color="#FFFFFF" />
                <Text className="font-sans-medium text-[12px] text-white">{c.name}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="flex-1 text-[16px] text-placeholder">{placeholder}</Text>
        )}
        <Icon as={open ? ChevronUp : ChevronDown} size={20} className="text-muted-foreground" />
      </Pressable>

      {open ? (
        <DropdownList>
          {sections.map((section) => (
            <View key={section.key}>
              {section.title ? (
                <Text variant="overline" className="px-4 pb-1 pt-3">
                  {section.title}
                </Text>
              ) : null}
              {section.items.map((category) => {
                const on = selectedIds.includes(category.id);
                return (
                  <OptionRow
                    key={category.id}
                    selected={on}
                    disabled={!on && full}
                    leading={
                      <Icon
                        as={categoryIcon(category.icon)}
                        size={17}
                        color={categoryColor(category)}
                      />
                    }
                    title={<Highlighted text={category.name} query={query} />}
                    trailing={
                      <View
                        className={cn(
                          'h-6 w-6 items-center justify-center rounded-md border',
                          on ? 'border-primary bg-primary' : 'border-control bg-card',
                        )}
                      >
                        {on ? (
                          <Icon as={Check} size={15} className="text-primary-foreground" />
                        ) : null}
                      </View>
                    }
                    onPress={() => onToggle(category)}
                  />
                );
              })}
            </View>
          ))}
          {typing && matches.length === 0 ? (
            <Text className="px-4 py-5 text-center text-[14px] text-muted-foreground">
              {t('categoryPicker.noMatch', { query: query.trim() })}
            </Text>
          ) : null}
          <Pressable
            role="button"
            onPress={() => setOpen(false)}
            className="items-center py-3 active:bg-muted"
          >
            <Text className="font-sans-semibold text-[14px] text-sage">
              {t('categoryPicker.done')}
            </Text>
          </Pressable>
        </DropdownList>
      ) : null}
    </View>
  );
}
