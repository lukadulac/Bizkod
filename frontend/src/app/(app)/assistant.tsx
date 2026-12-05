import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowUp, ChevronLeft, RotateCcw, Sparkles } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { assistantApi, type AssistantMessage } from '@/api/assistant';
import { toApiError } from '@/api/errors';
import type { ServiceSearchResult } from '@/api/marketplace-types';
import { Chip } from '@/components/chip';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar, HeroHeader } from '@/components/hero-header';
import { ServiceRow } from '@/components/service-cards';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useCurrentCity } from '@/hooks/use-current-city';
import { useErrorMessage } from '@/hooks/use-error-message';
import { THEME } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** A message on screen; assistant replies can carry recommended experiences. */
type Turn = AssistantMessage & { services?: ServiceSearchResult[] };

const SUGGESTIONS = ['food', 'tonight', 'solo', 'budget'] as const;
const MAX_CHARS = 2000;

/** The AI trip assistant (spec 0004): chat that recommends experiences in the current city. */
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

  const reset = () => {
    setTurns([]);
    setError(null);
    chat.reset();
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeroHeader>
        <HeaderBar
          left={
            <GlassIconButton
              icon={ChevronLeft}
              accessibilityLabel={t('common.back')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            />
          }
          title={
            <View>
              <Text className="font-display text-[20px] text-primary-foreground">
                {t('assistant.title')}
              </Text>
              <Text className="text-[13px] text-primary-foreground/80">
                {city ? t('assistant.subtitleCity', { city: city.name }) : t('assistant.subtitle')}
              </Text>
            </View>
          }
          right={
            turns.length > 0 ? (
              <GlassIconButton
                icon={RotateCcw}
                accessibilityLabel={t('assistant.newChat')}
                onPress={reset}
              />
            ) : undefined
          }
        />
      </HeroHeader>

      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-3 px-5 pt-5"
        contentContainerStyle={{ paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {turns.length === 0 ? (
          <View className="items-center gap-3 py-6">
            <View className="h-14 w-14 items-center justify-center rounded-[18px] bg-secondary">
              <Icon as={Sparkles} size={24} />
            </View>
            <Text className="text-center font-display text-[18px]">
              {t('assistant.emptyTitle')}
            </Text>
            <Text className="text-center text-muted-foreground">{t('assistant.emptyBody')}</Text>
            <View className="mt-2 flex-row flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((key) => (
                <Chip
                  key={key}
                  label={t(`assistant.suggestions.${key}`)}
                  selected={false}
                  onPress={() => send(t(`assistant.suggestions.${key}`))}
                />
              ))}
            </View>
          </View>
        ) : (
          turns.map((turn, i) => <Bubble key={i} turn={turn} />)
        )}

        {chat.isPending ? (
          <View className="flex-row items-center gap-2 self-start rounded-card border border-border bg-card px-4 py-3">
            <ActivityIndicator size="small" color={THEME.sage} />
            <Text className="text-muted-foreground">{t('assistant.thinking')}</Text>
          </View>
        ) : null}

        {error ? (
          <View className="gap-2 rounded-card border border-destructive/40 bg-card px-4 py-3">
            <Text className="text-destructive">{error}</Text>
            <Pressable role="button" onPress={retry} className="self-start active:opacity-70">
              <Text className="font-sans-semibold text-primary">{t('assistant.retry')}</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <View
        className="flex-row items-end gap-2 border-t border-border bg-background px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        <Input
          value={draft}
          onChangeText={setDraft}
          placeholder={t('assistant.placeholder')}
          accessibilityLabel={t('assistant.placeholder')}
          maxLength={MAX_CHARS}
          multiline
          className="h-auto max-h-32 min-h-[52px] flex-1 py-[14px]"
          onSubmitEditing={() => send(draft)}
          submitBehavior="submit"
          returnKeyType="send"
        />
        <Pressable
          role="button"
          accessibilityLabel={t('assistant.send')}
          disabled={!draft.trim() || chat.isPending}
          onPress={() => send(draft)}
          className={cn(
            'h-[52px] w-[52px] items-center justify-center rounded-field bg-primary active:scale-95',
            (!draft.trim() || chat.isPending) && 'opacity-40',
          )}
        >
          <Icon as={ArrowUp} size={22} className="text-primary-foreground" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ turn }: { turn: Turn }) {
  const mine = turn.role === 'user';
  return (
    <View className={cn('max-w-[88%] gap-2', mine ? 'self-end' : 'self-start')}>
      <View
        className={cn(
          'rounded-card px-4 py-3',
          mine ? 'rounded-br-md bg-primary' : 'rounded-bl-md border border-border bg-card',
        )}
      >
        <Text className={cn('text-[15px] leading-[21px]', mine && 'text-primary-foreground')}>
          {turn.content}
        </Text>
      </View>
      {turn.services?.length ? (
        <View className="gap-2">
          {turn.services.map((s) => (
            <ServiceRow key={s.id} service={s} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
