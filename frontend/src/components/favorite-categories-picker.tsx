import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { locationsApi, profilesApi, qk } from '@/api/marketplace';
import type { OwnProfile } from '@/api/marketplace-types';
import { FormMessage } from '@/components/form-message';
import { IconTile } from '@/components/icon-tile';
import { CategoryPill } from '@/components/map-search-panel';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';

const MAX_FAVORITES = 10;

/**
 * A row in Profile that drops down every category; tapping one adds it to or removes it from the
 * user's favorites and saves right away. The map, search and AI assistant list favorites first.
 */
export function FavoriteCategoriesPicker({ profile }: { profile: OwnProfile | undefined }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const categories = useQuery({
    queryKey: qk.categories,
    queryFn: locationsApi.categories,
    enabled: open,
  });
  const favorites = profile?.favoriteCategories ?? [];
  const selected = favorites.map((c) => c.id);

  const save = useMutation({
    mutationFn: (ids: string[]) => profilesApi.update({ favoriteCategoryIds: ids }),
    onSuccess: (updated) => client.setQueryData(qk.profileMe, updated),
    onError: (err) => setError(errorMessage(toApiError(err))),
  });

  const toggle = (id: string) => {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : selected.length < MAX_FAVORITES
        ? [...selected, id]
        : selected;
    if (next === selected) return;
    setError(null);
    // Shown at once; the server's answer replaces it.
    if (profile) {
      client.setQueryData<OwnProfile>(qk.profileMe, {
        ...profile,
        favoriteCategories: next
          .map((x) => categories.data?.find((c) => c.id === x) ?? favorites.find((c) => c.id === x))
          .filter((c) => c !== undefined),
      });
    }
    save.mutate(next);
  };

  return (
    <View>
      <Pressable
        role="button"
        aria-expanded={open}
        onPress={() => setOpen((o) => !o)}
        className="min-h-[60px] flex-row items-center gap-[14px] px-[14px] py-2 active:bg-muted/60"
      >
        <IconTile icon={Sparkles} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="font-sans-semibold text-[15px]">{t('account.favoriteCategories')}</Text>
          <Text variant="caption" numberOfLines={open ? undefined : 1}>
            {favorites.length
              ? favorites.map((c) => c.name).join(', ')
              : t('account.pickCategories')}
          </Text>
        </View>
        {/* Two icons, keyed, instead of rotating one: css-interop can't add a transform later. */}
        {open ? (
          <Icon key="up" as={ChevronUp} size={18} className="text-sage" />
        ) : (
          <Icon key="down" as={ChevronDown} size={18} className="text-sage" />
        )}
      </Pressable>
      {open ? (
        <View className="gap-2.5 px-[14px] pb-4">
          <Text variant="caption">{t('account.favoriteCategoriesHint')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {(categories.data ?? []).map((category) => (
              <CategoryPill
                key={category.id}
                category={category}
                size="sm"
                selected={selected.includes(category.id)}
                onPress={() => toggle(category.id)}
              />
            ))}
          </View>
          <FormMessage message={error} />
        </View>
      ) : null}
    </View>
  );
}
