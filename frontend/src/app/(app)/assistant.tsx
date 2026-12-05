import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, PenLine, Send, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { assistantApi, type AssistantMessage } from '@/api/assistant';
import { toApiError } from '@/api/errors';
import type { ServiceSearchResult } from '@/api/marketplace-types';
import { GlassSurface } from '@/components/glass';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeroHeader } from '@/components/hero-header';
import { Photo } from '@/components/photo';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatMoney } from '@/lib/format';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** A message on screen; assistant replies can carry recommended experiences. */
type Turn = AssistantMessage & { services?: ServiceSearchResult[] };

const SUGGESTIONS = ['liveMusic', 'budget', 'firstVisit'] as const;
const MAX_CHARS = 2000;
/** Room under the last message for the floating suggestions and composer. */
const COMPOSER_SPACE = 150;

/**
 * The AI trip assistant (spec 0004), as drawn in the design file's "AI chat" artboard: green
 * header, chat bubbles with experience cards, floating suggestions and a dark glass composer.
 */
export default function AssistantScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const errorMessage = useErrorMessage();
  const { city } = useCurrentCity();
  const scroll = useRef<ScrollViewInstance>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const chat = useMutation({
    mutationFn: (history: Turn[]) =>
      assistantApi.chat({
        messages: history.map(({ role, content }) => ({ role, content })),
        cityId: city?.id,
      }),
    onSuccess: (res) => {
      setTurns((prev) => [...prev, { ...res.message, services: res.services }]);
    },
    onError: (err) => setError(errorMessage(toApiError(err))),
  });

  const send = (text: string) => {
    const content = text.trim();
    if (!content || chat.isPending) return;
    const history: Turn[] = [...turns, { role: 'user', content }];
    setTurns(history);
    setDraft('');
    setError(null);
    chat.mutate(history);
  };

  // After a failure the last turn is the user's unanswered message: send the same history again.
  const retry = () => {
    setError(null);
    chat.mutate(turns);
  };

  const newChat = () => {
    setTurns([]);
    setDraft('');
    setError(null);
    chat.reset();
  };

  const canSend = !!draft.trim() && !chat.isPending;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeroHeader>
        <View className="flex-row items-center justify-between gap-3">
          <GlassIconButton
            icon={ChevronLeft}
            accessibilityLabel={t('common.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
          <View className="min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-tile bg-accent">
              <Icon as={Sparkles} size={18} className="text-foreground" />
            </View>
            <View className="gap-0.5">
              <Text className="font-display text-[16px] text-primary-foreground">
                {t('assistant.title')}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <View className="h-1.5 w-1.5 rounded-full bg-positive" />
                <Text className="text-[12px] text-primary-foreground/80">
                  {t('assistant.online')}
                </Text>
              </View>
            </View>
          </View>
          <GlassIconButton
            icon={PenLine}
            accessibilityLabel={t('assistant.newChat')}
            onPress={newChat}
          />
        </View>
      </HeroHeader>

      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-3.5 px-4 pt-5"
        contentContainerStyle={{ paddingBottom: COMPOSER_SPACE + Math.max(insets.bottom, 12) }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        <View className="self-center rounded-lg bg-muted px-2.5 py-1">
          <Text className="text-[12px] text-muted-foreground">{t('assistant.today')}</Text>
        </View>

        {/* Shown on screen only; the conversation sent to the API starts with the user. */}
        <BotMessage
          text={city ? t('assistant.greetingCity', { city: city.name }) : t('assistant.greeting')}
        />

        {turns.map((turn, i) =>
          turn.role === 'user' ? (
            <UserMessage key={i} text={turn.content} />
          ) : (
            <BotMessage key={i} text={turn.content} services={turn.services} />
          ),
        )}

        {chat.isPending ? <TypingIndicator label={t('assistant.typing')} /> : null}

        {error ? (
          <BotRow>
            <View className="gap-2 rounded-[20px] rounded-bl-[6px] border border-destructive/40 bg-card px-4 py-3">
              <Text className="text-[15px] leading-[23px] text-destructive">{error}</Text>
              <Pressable
                role="button"
                onPress={retry}
                hitSlop={8}
                className="self-start active:opacity-70"
              >
                <Text className="font-sans-semibold text-[14px] text-sage">
                  {t('assistant.retry')}
                </Text>
              </Pressable>
            </View>
          </BotRow>
        ) : null}
      </ScrollView>

      {/* Floating suggestions and composer, over the end of the conversation. */}
      <View
        pointerEvents="box-none"
        className="absolute bottom-0 left-0 right-0 gap-2.5"
        style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-2 px-4"
        >
          {SUGGESTIONS.map((key) => (
            <Pressable
              key={key}
              role="button"
              disabled={chat.isPending}
              onPress={() => send(t(`assistant.suggestions.${key}`))}
              className={cn('active:scale-95', chat.isPending && 'opacity-60')}
            >
              <GlassSurface
                variant="clear"
                interactive
                colorScheme="light"
                fallbackClassName="border-white/70 bg-background/75"
                className="h-[38px] items-center justify-center rounded-tile px-3.5"
              >
                <Text className="font-sans-semibold text-[13px] text-foreground">
                  {t(`assistant.suggestions.${key}`)}
                </Text>
              </GlassSurface>
            </Pressable>
          ))}
        </ScrollView>

        <View className="px-4">
          <GlassSurface
            tint={THEME.primary}
            fallbackClassName="border-white/25 bg-primary/80"
            className="flex-row items-center gap-2 rounded-[22px] p-2"
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('assistant.placeholder')}
              placeholderTextColor="rgba(248,246,238,0.6)"
              accessibilityLabel={t('assistant.message')}
              maxLength={MAX_CHARS}
              onSubmitEditing={() => send(draft)}
              submitBehavior="submit"
              returnKeyType="send"
              className={cn(
                'h-11 min-w-0 flex-1 px-2.5 font-sans text-[15px] text-primary-foreground',
                Platform.OS === 'web' && 'outline-none',
              )}
            />
            <Pressable
              role="button"
              accessibilityLabel={t('assistant.send')}
              disabled={!canSend}
              onPress={() => send(draft)}
              className={cn(
                'h-11 w-11 items-center justify-center rounded-icon bg-background active:scale-95',
                !canSend && 'opacity-50',
              )}
            >
              <Icon as={Send} size={18} className="text-foreground" />
            </Pressable>
          </GlassSurface>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function UserMessage({ text }: { text: string }) {
  return (
    <View className="max-w-[78%] self-end rounded-[20px] rounded-br-[6px] bg-primary px-4 py-3">
      <Text className="text-[15px] leading-[22px] text-primary-foreground">{text}</Text>
    </View>
  );
}

/** The assistant's avatar next to its content. */
function BotRow({ children }: { children: React.ReactNode }) {
  return (
    <View className="max-w-[88%] flex-row gap-2.5 self-start">
      <View className="mt-0.5 h-[30px] w-[30px] items-center justify-center rounded-[10px] bg-secondary">
        <Icon as={Sparkles} size={15} className="text-foreground" />
      </View>
      <View className="min-w-0 flex-shrink gap-2.5">{children}</View>
    </View>
  );
}

function BotMessage({ text, services }: { text: string; services?: ServiceSearchResult[] }) {
  return (
    <BotRow>
      <View className="rounded-[20px] rounded-bl-[6px] border border-border bg-card px-4 py-3">
        <Text className="text-[15px] leading-[23px]">{text}</Text>
      </View>
      {services?.length ? (
        <View className="gap-2">
          {services.map((s) => (
            <ChatServiceCard key={s.id} service={s} />
          ))}
        </View>
      ) : null}
    </BotRow>
  );
}

/** Compact experience card inside a reply: photo, title, "Theme · €45 / person", chevron. */
function ChatServiceCard({ service }: { service: ServiceSearchResult }) {
  const { t } = useTranslation();
  const theme =
    service.categories.find((c) => c.kind === 'theme')?.name ?? service.categories[0]?.name;
  const price = t('services.perPerson', {
    price: formatMoney(service.priceAmount, service.currency),
  });
  return (
    <Pressable
      role="link"
      onPress={() => router.push({ pathname: '/services/[id]', params: { id: service.id } })}
      className="flex-row items-center gap-3 rounded-2xl border border-border bg-card py-2 pl-2 pr-3 active:scale-[0.98]"
    >
      <Photo
        url={service.coverPhoto?.thumbnailUrl ?? service.coverPhoto?.url}
        fallbackId={service.id}
        className="h-14 w-14 rounded-tile"
      />
      <View className="min-w-0 flex-1 gap-[3px]">
        <Text numberOfLines={1} className="font-sans-semibold text-[14px]">
          {service.title}
        </Text>
        <Text numberOfLines={1} className="text-[12px] text-muted-foreground">
          {[theme, price].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Icon as={ChevronRight} size={16} className="text-sage" />
    </Pressable>
  );
}

/** Three bouncing dots in a reply bubble while the assistant works. */
function TypingIndicator({ label }: { label: string }) {
  // Created once; useState keeps them out of refs, which React must not read during render.
  const [dots] = useState(() => [0, 1, 2].map(() => new Animated.Value(0.25)));

  useEffect(() => {
    const loops = dots.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(value, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0.25, duration: 300, useNativeDriver: true }),
          Animated.delay((2 - i) * 150 + 300),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);

  return (
    <BotRow>
      <View
        role="status"
        accessibilityLabel={label}
        className="flex-row gap-[5px] rounded-[20px] rounded-bl-[6px] border border-border bg-card px-4 py-[14px]"
      >
        {dots.map((opacity, i) => (
          <Animated.View
            key={i}
            className="h-[7px] w-[7px] rounded-full bg-sage"
            style={{
              opacity,
              transform: [
                {
                  translateY: opacity.interpolate({ inputRange: [0.25, 1], outputRange: [0, -3] }),
                },
              ],
            }}
          />
        ))}
      </View>
    </BotRow>
  );
}
