import { router } from 'expo-router';
import { ChevronRight, Heart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { ServiceCard as ServiceCardData, UserBlock } from '@/api/marketplace-types';
import { GlassSurface } from '@/components/glass';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useFavorites } from '@/hooks/use-favorites';
import { formatDuration, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

type CardService = ServiceCardData & { guide?: UserBlock; nextSlotAt?: string | null };

const openService = (id: string) => router.push({ pathname: '/services/[id]', params: { id } });
const themeName = (s: CardService) =>
  s.categories.find((c) => c.kind === 'theme')?.name ?? s.categories[0]?.name;

/** Heart over a photo; only rendered for Tourists. */
export function FavoriteButton({
  serviceId,
  className,
}: {
  serviceId: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const favorites = useFavorites();
  if (!favorites.enabled) return null;
  const saved = favorites.isSaved(serviceId);
  return (
    <Pressable
      role="button"
      aria-pressed={saved}
      accessibilityLabel={saved ? t('services.unsave') : t('services.save')}
      onPress={() => favorites.toggle(serviceId)}
      hitSlop={6}
      className={cn('h-9 w-9 rounded-tile active:scale-95', className)}
    >
      {/* Clear glass over photos; the scrim fallback keeps the heart readable on light images. */}
      <GlassSurface
        variant="clear"
        interactive
        fallbackClassName="bg-ink/30"
        className={cn(
          'h-full w-full items-center justify-center',
          className?.includes('rounded-icon') ? 'rounded-icon' : 'rounded-tile',
        )}
      >
        <Icon
          as={Heart}
          size={17}
          className="text-white"
          fill={saved ? '#FFFFFF' : 'transparent'}
        />
      </GlassSurface>
    </Pressable>
  );
}

/** Big carousel card (Home "Top rated"): photo with category, heart and price, then title and Guide. */
export function ServiceCardLarge({
  service,
  cityName,
  className,
}: {
  service: CardService;
  cityName?: string;
  /** Width override, e.g. `w-full` in the assistant chat. */
  className?: string;
}) {
  const { t } = useTranslation();
  const theme = themeName(service);
  return (
    <Pressable
      role="link"
      onPress={() => openService(service.id)}
      className={cn('w-[264px] gap-2.5 active:opacity-90', className)}
    >
      <View className="relative h-[196px] overflow-hidden rounded-card">
        <Photo url={service.coverPhoto?.url} fallbackId={service.id} className="absolute inset-0" />
        {theme ? (
          <Badge variant="glass" className="absolute left-2.5 top-2.5">
            <Text>{theme}</Text>
          </Badge>
        ) : null}
        <FavoriteButton serviceId={service.id} className="absolute right-2.5 top-2.5" />
        <Badge variant="scrim" className="absolute bottom-2.5 right-2.5">
          <Text>
            {t('services.perBooking', {
              price: formatMoney(service.priceAmount, service.currency),
            })}
          </Text>
        </Badge>
      </View>
      <View className="gap-1 px-1">
        <Text numberOfLines={1} className="font-sans-semibold text-[16px]">
          {service.title}
        </Text>
        <View className="flex-row items-center gap-2">
          <Rating rating={service.rating} />
          <Text variant="muted" numberOfLines={1} className="flex-1">
            · {service.guide ? `${service.guide.firstName} · ` : ''}
            {cityName ?? formatDuration(service.durationMinutes)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/** List row (Home "All", Saved, profile): small photo, title, meta, price, chevron. */
export function ServiceRow({
  service,
  meta,
  onPress,
}: {
  service: CardService;
  meta?: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      role="link"
      onPress={onPress ?? (() => openService(service.id))}
      className="flex-row items-center gap-[14px] rounded-button bg-glass p-2.5 shadow-md shadow-ink/10 active:opacity-90"
    >
      <Photo
        url={service.coverPhoto?.thumbnailUrl ?? service.coverPhoto?.url}
        fallbackId={service.id}
        className="h-[72px] w-[72px] rounded-[14px]"
      />
      <View className="min-w-0 flex-1 gap-1">
        <Text numberOfLines={1} className="font-sans-semibold text-[15px]">
          {service.title}
        </Text>
        <Text variant="muted" numberOfLines={1}>
          {meta ??
            [themeName(service), formatDuration(service.durationMinutes)]
              .filter(Boolean)
              .join(' · ')}
        </Text>
        <View className="flex-row items-center gap-2">
          <Text variant="price">
            {t('services.perBooking', {
              price: formatMoney(service.priceAmount, service.currency),
            })}
          </Text>
          <Rating rating={service.rating} />
        </View>
      </View>
      <Icon as={ChevronRight} size={18} className="text-sage" />
    </Pressable>
  );
}
