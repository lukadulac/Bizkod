import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';

/** A page of the web admin console: title, one line of description, actions on the right. */
export function AdminPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-10 py-8">
      <View className="w-full max-w-[1200px] gap-6 self-center">
        <View className="flex-row flex-wrap items-end justify-between gap-4">
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h1" role="heading">
              {title}
            </Text>
            {description ? <Text variant="lead">{description}</Text> : null}
          </View>
          {actions ? <View className="flex-row items-center gap-2">{actions}</View> : null}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}
