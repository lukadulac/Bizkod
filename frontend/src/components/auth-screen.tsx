import { router } from 'expo-router';
import { ChevronLeft, Compass, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassIconButton, GlassIconTile } from '@/components/glass-icon-button';
import { HeaderBar, HeroHeader } from '@/components/hero-header';
import { SceneArt, type SceneKind } from '@/components/scene-art';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type AuthScreenProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Optional line pinned to the bottom ("New here? Create an account"). */
  footer?: ReactNode;
} & (
  | { variant: 'hero'; tall?: boolean }
  | { variant: 'compact'; icon: LucideIcon; backHref?: '/login' | '/forgot-password' }
);

/** Shared frame of the four auth screens: green header, scrolling form, keyboard handling. */
export function AuthScreen(props: AuthScreenProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {props.variant === 'hero' ? (
        <HeroHeader
          className={cn(
            'justify-between px-6 pb-[26px]',
            props.tall ? 'min-h-[300px]' : 'min-h-[256px]',
          )}
        >
          <PhotoStack small={!props.tall} />
          <View className="flex-row items-center gap-2.5">
            <GlassIconTile icon={Compass} />
            <Text className="font-display text-[16px] tracking-[0.3px] text-primary-foreground">
              {t('common.appName')}
            </Text>
          </View>
          <View className={cn('gap-1.5', props.tall ? 'mt-[88px]' : 'mt-14')}>
            <Text variant="h1" role="heading" className="text-primary-foreground">
              {props.title}
            </Text>
            <Text className="max-w-[280px] text-primary-foreground/85">{props.subtitle}</Text>
          </View>
        </HeroHeader>
      ) : (
        <HeroHeader>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace(props.backHref ?? '/login')
                }
              />
            }
            title={
              <Text variant="h2" role="heading" className="text-primary-foreground">
                {props.title}
              </Text>
            }
            right={
              <View
                aria-hidden
                className="h-11 w-11 items-center justify-center rounded-icon border border-white/40 bg-white/15"
              >
                <Icon as={props.icon} size={20} className="text-primary-foreground" />
              </View>
            }
          />
          <Text className="text-[14px] leading-[21px] text-primary-foreground/85">
            {props.subtitle}
          </Text>
        </HeroHeader>
      )}

      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow gap-4 px-6 pt-7"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {props.children}
        <View className="flex-1" />
        {props.footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Three tilted "photos" in the corner of the login and register headers (decorative). */
function PhotoStack({ small }: { small: boolean }) {
  const cards: { kind: SceneKind; rotate: string; right: number; top: number }[] = [
    { kind: 'walk', rotate: '-10deg', right: small ? 94 : 112, top: small ? 10 : 18 },
    { kind: 'food', rotate: '3deg', right: small ? 57 : 66, top: small ? -4 : 2 },
    { kind: 'night', rotate: '11deg', right: 20, top: small ? 12 : 20 },
  ];
  return (
    <View aria-hidden pointerEvents="none" className="absolute inset-0">
      {cards.map((card) => (
        <View
          key={card.kind}
          className={cn(
            'absolute overflow-hidden rounded-2xl border-2 border-white/55 shadow-lg shadow-black/45',
            small ? 'h-[76px] w-[60px]' : 'h-[94px] w-[74px]',
          )}
          style={{ right: card.right, top: 56 + card.top, transform: [{ rotate: card.rotate }] }}
        >
          <SceneArt kind={card.kind} />
        </View>
      ))}
    </View>
  );
}
