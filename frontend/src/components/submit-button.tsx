import { ActivityIndicator, View } from 'react-native';

import { Button, ButtonArrow } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { THEME } from '@/lib/theme';

/** The 60 px primary CTA of every form; the arrow turns into a spinner while submitting. */
export function SubmitButton({
  label,
  onPress,
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button size="cta" onPress={onPress} disabled={loading || disabled} aria-busy={loading}>
      <Text>{label}</Text>
      {loading ? (
        <View className="h-11 w-11 items-center justify-center rounded-[13px] bg-accent">
          <ActivityIndicator color={THEME.foreground} />
        </View>
      ) : (
        <ButtonArrow />
      )}
    </Button>
  );
}
