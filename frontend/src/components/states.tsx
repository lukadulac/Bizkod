import { CircleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { THEME } from '@/lib/theme';

/** Centered spinner while the first load is in flight. */
export function LoadingState() {
  return (
    <View className="items-center py-16">
      <ActivityIndicator color={THEME.sage} />
    </View>
  );
}

/** Friendly empty list: icon tile, title, one line, optional action. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <View className="items-center gap-3 rounded-card bg-glass px-5 py-8 shadow-md shadow-ink/10">
      <View className="h-14 w-14 items-center justify-center rounded-[18px] bg-secondary">
        <Icon as={icon} size={24} />
      </View>
      <Text className="text-center font-display text-[18px]">{title}</Text>
      {body ? (
        <Text className="text-center text-[14px] leading-[21px] text-muted-foreground">{body}</Text>
      ) : null}
      {action}
    </View>
  );
}

/** A failed load with a retry button. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  return (
    <EmptyState
      icon={CircleAlert}
      title={t('common.loadFailed')}
      body={errorMessage(toApiError(error))}
      action={
        onRetry ? (
          <Button variant="outline" onPress={onRetry}>
            <Text>{t('common.retry')}</Text>
          </Button>
        ) : undefined
      }
    />
  );
}
