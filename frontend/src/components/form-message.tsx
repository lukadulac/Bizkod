import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A form-level message above the submit button: an error (wrong password, offline…) or a notice. */
export function FormMessage({
  message,
  tone = 'error',
}: {
  message?: string | null;
  tone?: 'error' | 'success';
}) {
  if (!message) return null;
  const error = tone === 'error';
  return (
    <View
      role={error ? 'alert' : 'status'}
      className={cn(
        'flex-row items-start gap-2.5 rounded-field border px-[14px] py-3',
        error ? 'border-destructive/25 bg-destructive/10' : 'border-positive bg-secondary',
      )}
    >
      <Icon
        as={error ? CircleAlert : CircleCheck}
        size={18}
        className={error ? 'text-destructive' : 'text-foreground'}
      />
      <Text
        className={cn(
          'flex-1 text-[14px] leading-[20px]',
          error ? 'text-destructive' : 'text-foreground',
        )}
      >
        {message}
      </Text>
    </View>
  );
}
