import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { useId, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type TextFieldProps = Omit<ComponentProps<typeof Input>, 'secureTextEntry'> & {
  label: string;
  /** Sage icon inside the field on the left (mail, lock, phone…). */
  icon?: LucideIcon;
  /** Small note under the field. */
  hint?: string;
  hintIcon?: LucideIcon;
  /** Replaces the hint and turns the border red. */
  error?: string;
  /** Password field with a show/hide button. */
  password?: boolean;
};

/** Label, field and message, as every form in the design lays them out. */
export function TextField({
  label,
  icon,
  hint,
  hintIcon,
  error,
  password = false,
  className,
  ...props
}: TextFieldProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <View className="gap-2">
      <Label nativeID={`${id}-label`}>{label}</Label>
      <View className="relative justify-center">
        {icon ? (
          <View pointerEvents="none" className="absolute left-[14px] z-10">
            <Icon as={icon} size={18} className="text-sage" />
          </View>
        ) : null}
        <Input
          aria-labelledby={`${id}-label`}
          invalid={!!error}
          aria-describedby={error || hint ? messageId : undefined}
          secureTextEntry={password && !visible}
          autoCapitalize={password ? 'none' : props.autoCapitalize}
          className={cn(icon && 'pl-11', password && 'pr-[52px]', className)}
          {...props}
        />
        {password ? (
          <Pressable
            role="button"
            accessibilityLabel={visible ? t('form.hidePassword') : t('form.showPassword')}
            onPress={() => setVisible((v) => !v)}
            className="absolute right-1 h-11 w-11 items-center justify-center rounded-tile active:bg-muted"
          >
            <Icon as={visible ? EyeOff : Eye} size={18} className="text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text
          nativeID={messageId}
          role="alert"
          className="font-sans-medium text-[13px] text-destructive"
        >
          {error}
        </Text>
      ) : hint ? (
        <View nativeID={messageId} className="flex-row items-center gap-1.5">
          {hintIcon ? <Icon as={hintIcon} size={14} className="text-muted-foreground" /> : null}
          <Text variant="caption">{hint}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** "or continue with" line between two groups of buttons. */
export function TextDivider({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-border" />
      <Text variant="caption">{label}</Text>
      <View className="h-px flex-1 bg-border" />
    </View>
  );
}
