import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Clock, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native';

import { qk, servicesApi } from '@/api/marketplace';
import type { ServiceSearchResult } from '@/api/marketplace-types';
import { Frost } from '@/components/frost';
import { GuideBlock } from '@/components/guide-block';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { FavoriteButton } from '@/components/service-cards';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { categoryColor, categoryIcon, primaryCategory } from '@/lib/category-icons';
import { formatDate, formatDuration, formatMoney, formatTime } from '@/lib/format';
import { absoluteUrl } from '@/lib/config';

/** Height of the collapsed sheet above the bottom inset (handle, summary, button). */
const PEEK_HEIGHT = 262;
/** Share of the screen the expanded sheet covers. */
const SHEET_RATIO = 0.86;
/** Drag distance (px) or speed (px/ms) that moves the sheet to the next position. */
const DRAG_STEP = 70;
const FLICK = 0.8;

const SPRING = { useNativeDriver: true, damping: 24, stiffness: 240, mass: 0.9 } as const;

/**
 * Bottom sheet for the Service picked on the map, as in map apps: it slides up to a summary,
 * drags up to the full details and drags down (or the map is tapped) to close.
 */
export function ServiceSheet({
  service,
  bottomInset,
  onClose,
}: {
  service: ServiceSearchResult | null;
  /** Space under the content (the tab bar); the sheet's background still reaches the screen edge. */
  bottomInset: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { height: windowHeight } = useWindowDimensions();
  const sheetHeight = Math.round(windowHeight * SHEET_RATIO);
  const peek = sheetHeight - (PEEK_HEIGHT + bottomInset);
  const hidden = sheetHeight + 24;

  // Keep showing the last Service while the sheet slides away.
  const [shown, setShown] = useState(service);
  const [expanded, setExpanded] = useState(false);
  if (service && service.id !== shown?.id) {
    setShown(service);
    setExpanded(false);
  }
  const [translateY] = useState(() => new Animated.Value(hidden));

  const serviceId = service?.id ?? null;
  useEffect(() => {
    Animated.spring(translateY, { ...SPRING, toValue: serviceId ? peek : hidden }).start();
  }, [serviceId, translateY, peek, hidden]);

  const snap = (to: 'expanded' | 'peek') => {
    setExpanded(to === 'expanded');
    Animated.spring(translateY, { ...SPRING, toValue: to === 'expanded' ? 0 : peek }).start();
  };

  const detail = useQuery({
    queryKey: qk.service(shown?.id ?? ''),
    queryFn: () => servicesApi.get(shown?.id ?? ''),
    enabled: !!shown && expanded,
  });

  // Dragging the top part moves the sheet; taps still reach the buttons inside it.
  const start = expanded ? 0 : peek;
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_e, g) => {
      translateY.setValue(Math.min(hidden, Math.max(-24, start + g.dy)));
    },
    onPanResponderRelease: (_e, g) => {
      const goingDown = g.vy > FLICK || g.dy > DRAG_STEP;
      const goingUp = g.vy < -FLICK || g.dy < -DRAG_STEP;
      if (goingDown) {
        if (expanded && start + g.dy < peek + DRAG_STEP) snap('peek');
        else onClose();
      } else if (goingUp) snap('expanded');
      else snap(expanded ? 'expanded' : 'peek');
    },
    onPanResponderTerminate: () => snap(expanded ? 'expanded' : 'peek'),
  });

  if (!shown) return null;
  const theme = primaryCategory(shown.categories);
  const open = () => router.push({ pathname: '/services/[id]', params: { id: shown.id } });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: sheetHeight,
        transform: [{ translateY }],
      }}
    >
      <View className="flex-1 overflow-hidden rounded-t-[28px] border border-b-0 border-glass-edge">
        <Frost intensity={70} className="bg-glass" />
        <View {...pan.panHandlers} className="px-5">
          <Pressable
            role="button"
            accessibilityLabel={t(expanded ? 'map.collapseSheet' : 'map.expandSheet')}
            onPress={() => snap(expanded ? 'peek' : 'expanded')}
            hitSlop={12}
            className="items-center pb-3 pt-2.5"
          >
            <View className="h-1.5 w-10 rounded-full bg-control" />
          </Pressable>

          <View className="flex-row gap-3.5">
            <Pressable role="link" onPress={open} className="active:opacity-90">
              <Photo
                url={shown.coverPhoto?.thumbnailUrl}
                fallbackId={shown.id}
                className="h-[96px] w-[96px] rounded-button"
              />
              <FavoriteButton serviceId={shown.id} className="absolute right-1.5 top-1.5 h-8 w-8" />
            </Pressable>
            <View className="flex-1 gap-1">
              {theme ? (
                <View className="flex-row items-center gap-1.5">
                  <Icon as={categoryIcon(theme.icon)} size={13} color={categoryColor(theme)} />
                  <Text
                    className="font-sans-semibold text-[12px] uppercase tracking-[1px]"
                    style={{ color: categoryColor(theme) }}
                  >
                    {theme.name}
                  </Text>
                </View>
              ) : null}
              <Text className="font-display text-[18px] leading-[22px]" numberOfLines={2}>
                {shown.title}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <Rating rating={shown.rating} />
                <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
                  · {shown.guide.firstName} · {formatDuration(shown.durationMinutes)}
                </Text>
              </View>
            </View>
            <Pressable
              role="button"
              accessibilityLabel={t('map.closeSheet')}
              onPress={onClose}
              hitSlop={8}
              className="h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-70"
            >
              <Icon as={X} size={16} className="text-muted-foreground" />
            </Pressable>
          </View>

          <View className="mt-3 flex-row items-center gap-1.5">
            <Icon as={Clock} size={14} className="text-sage" />
            <Text className="text-[13px] text-muted-foreground">
              {shown.nextSlotAt
                ? t('map.nextFree', {
                    when: `${formatDate(shown.nextSlotAt)}, ${formatTime(shown.nextSlotAt)}`,
                  })
                : t('map.noFreeTimes')}
            </Text>
          </View>

          <View className="mt-3.5 flex-row items-center gap-3">
            <View className="flex-1">
              <Text className="font-display text-[20px]">
                {formatMoney(shown.priceAmount, shown.currency)}
              </Text>
              <Text className="text-[12px] text-muted-foreground">
                {t('services.perBookingShort')}
              </Text>
            </View>
            <Pressable
              role="link"
              onPress={open}
              className="h-12 items-center justify-center rounded-button bg-primary px-6 active:opacity-90"
            >
              <Text className="font-sans-semibold text-[15px] text-primary-foreground">
                {t('map.seeTimes')}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          scrollEnabled={expanded}
          className="mt-5"
          contentContainerClassName="gap-5 px-5"
          contentContainerStyle={{ paddingBottom: bottomInset + 24 }}
        >
          {absoluteUrl(shown.coverPhoto?.url) ? (
            <Photo
              url={shown.coverPhoto?.url}
              fallbackId={shown.id}
              className="h-52 w-full rounded-button"
            />
          ) : null}
          <View className="gap-2">
            <Text className="font-display text-[18px]">{t('services.about')}</Text>
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {detail.data?.description ?? ' '}
            </Text>
          </View>
          <GuideBlock guide={shown.guide} />
          <View className="gap-1">
            <Text className="font-display text-[18px]">{t('services.meetingPoint')}</Text>
            <Text className="text-[14px] text-muted-foreground">
              {t('services.meetingPointNote')}
            </Text>
          </View>
        </ScrollView>
      </View>
    </Animated.View>
  );
}
