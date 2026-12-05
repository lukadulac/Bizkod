import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { PenLine, Send, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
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

import { assistantApi, type AssistantMessage, type AssistantService } from '@/api/assistant';
import { toApiError } from '@/api/errors';
import { qk } from '@/api/marketplace';
import { ChatMarkdown } from '@/components/chat-markdown';
import { FLOATING_BAR_SPACE } from '@/components/floating-tab-bar';
import { Frost, PageGlows } from '@/components/frost';
import { GlassIconButton, GlassIconTile } from '@/components/glass-icon-button';
import { HeaderBar, HeroHeader } from '@/components/hero-header';
import { ServiceCardLarge } from '@/components/service-cards';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { useUserLocation } from '@/hooks/use-user-location';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useTabBarStore } from '@/store/tab-bar-store';

/** A message on screen; assistant replies can carry recommended experiences. */
type Turn = AssistantMessage & { services?: AssistantService[] };

const MAX_CHARS = 2000;
/** Room under the last message for the floating composer. */
const COMPOSER_SPACE = 90;

/**
 * The AI trip assistant (spec 0004): green header, glass chat bubbles with the app's experience
 * rows, suggestion chips and a frosted composer like the tab bar.
 */
export default function AssistantScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const { city } = useCurrentCity();
  // With location allowed, the assistant knows the nearest city.
  const { coords } = useUserLocation();
  const client = useQueryClient();
  const scroll = useRef<ScrollViewInstance>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const chat = useMutation({
    mutationFn: (history: Turn[]) =>
      assistantApi.chat({
        messages: history.map(({ role, content }) => ({ role, content })),
        cityId: city?.id,
        location: coords ? { latitude: coords.latitude, longitude: coords.longitude } : undefined,
      }),
    onSuccess: (res) => {
      setTurns((prev) => [...prev, { ...res.message, services: res.services }]);
      // It saved the user's favorite categories: Profile and the map pick them up.
      if (res.profileUpdated) void client.invalidateQueries({ queryKey: qk.profileMe });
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

  // Over the floating tab bar; while typing, the bar steps aside and the composer sits on the
  // keyboard.
  const keyboard = useKeyboardVisible();
  const setTabBarHidden = useTabBarStore((s) => s.setHidden);
  useFocusEffect(
    useCallback(() => {
      setTabBarHidden(keyboard);
      return () => setTabBarHidden(false);
    }, [keyboard, setTabBarHidden]),
  );
  const composerBottom = keyboard ? 10 : FLOATING_BAR_SPACE + 8;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* The same soft glows as other pages, behind the glass bubbles (drawn first, under all). */}
      <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 top-0">
        <PageGlows />
      </View>
      <HeroHeader>
        <HeaderBar
          left={<GlassIconTile icon={Sparkles} />}
          title={
            <View className="flex-row items-center gap-2.5">
              <View className="min-w-0 flex-1 gap-0.5">
                <Text
                  numberOfLines={1}
                  className="font-display text-[18px] text-primary-foreground"
                >
                  {t('assistant.title')}
                </Text>
                <View className="flex-row items-center gap-1.5">
                  <View className="h-1.5 w-1.5 rounded-full bg-positive" />
                  <Text className="text-[12px] text-primary-foreground/80">
                    {city ? t('assistant.onlineIn', { city: city.name }) : t('assistant.online')}
                  </Text>
                </View>
              </View>
            </View>
          }
          right={
            <GlassIconButton
              icon={PenLine}
              accessibilityLabel={t('assistant.newChat')}
              onPress={newChat}
            />
          }
        />
      </HeroHeader>

      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-3.5 px-4 pt-5"
        contentContainerStyle={{ paddingBottom: COMPOSER_SPACE + composerBottom }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        <View className="self-center rounded-lg bg-glass-wash px-2.5 py-1">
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
            <View className="gap-2 rounded-[20px] rounded-bl-[6px] border border-destructive/40 bg-glass px-4 py-3 shadow-md shadow-ink/10">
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

      {/* Floating composer, over the end of the conversation. */}
      <View
        pointerEvents="box-none"
        className="absolute bottom-0 left-0 right-0 gap-2.5"
        style={{ paddingBottom: composerBottom }}
      >
        <View className="px-4">
          <View className="flex-row items-center gap-2 overflow-hidden rounded-full border border-glass-edge py-1.5 pl-2 pr-1.5">
            <Frost intensity={60} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('assistant.placeholder')}
              placeholderTextColor={THEME.placeholder}
              accessibilityLabel={t('assistant.message')}
              maxLength={MAX_CHARS}
              onSubmitEditing={() => send(draft)}
              submitBehavior="submit"
              returnKeyType="send"
              className={cn(
                'h-11 min-w-0 flex-1 px-3 font-sans text-[15px] text-foreground',
                Platform.OS === 'web' && 'outline-none',
              )}
            />
            <Pressable
              role="button"
              accessibilityLabel={t('assistant.send')}
              disabled={!canSend}
              onPress={() => send(draft)}
              className={cn(
                'h-11 w-11 items-center justify-center rounded-full bg-primary active:scale-95',
                !canSend && 'opacity-40',
              )}
            >
              <Icon as={Send} size={18} color={THEME.primaryForeground} />
            </Pressable>
          </View>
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
    <View className="max-w-[92%] flex-row gap-2.5 self-start">
      <View className="mt-0.5 h-[30px] w-[30px] items-center justify-center rounded-full bg-primary">
        <Icon as={Sparkles} size={15} color={THEME.primaryForeground} />
      </View>
      <View className="min-w-0 flex-shrink gap-2.5">{children}</View>
    </View>
  );
}

function BotMessage({ text, services }: { text: string; services?: AssistantService[] }) {
  return (
    <BotRow>
      <View className="rounded-[20px] rounded-bl-[6px] bg-glass px-4 py-3 shadow-md shadow-ink/10">
        <ChatMarkdown text={text} />
      </View>
      {services?.length ? (
        <View className="gap-3">
          {services.map((s) => (
            <ServiceCardLarge key={s.id} service={s} cityName={s.city.name} className="w-full" />
          ))}
        </View>
      ) : null}
    </BotRow>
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
        className="flex-row gap-[5px] rounded-[20px] rounded-bl-[6px] bg-glass px-4 py-[14px] shadow-md shadow-ink/10"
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
