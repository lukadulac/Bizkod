import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { passwordChecks } from '@/lib/validation';

/** Three-bar strength meter and checklist under a new password (Reset password design). */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useTranslation();
  const checks = passwordChecks(password);
  const barColor =
    checks.score === 3 ? 'bg-primary' : checks.score === 2 ? 'bg-sage' : 'bg-control';
  const label = !password
    ? ''
    : t(`auth.strength.${checks.score === 3 ? 'strong' : checks.score === 2 ? 'good' : 'weak'}`);

  const items = [
    { ok: checks.length, text: t('auth.strength.length') },
    { ok: checks.number, text: t('auth.strength.number') },
    { ok: checks.upper, text: t('auth.strength.upper') },
  ];

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View aria-hidden className="flex-1 flex-row gap-1.5">
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                password && i <= checks.score ? barColor : 'bg-border',
              )}
            />
          ))}
        </View>
        <Text
          aria-live="polite"
          className="w-14 text-right font-sans-semibold text-[12px] text-muted-foreground"
        >
          {label}
        </Text>
      </View>
      <View className="gap-2">
        {items.map((item) => (
          <View key={item.text} className="flex-row items-center gap-2.5">
            <View
              className={cn(
                'h-5 w-5 items-center justify-center rounded-[7px]',
                item.ok ? 'bg-primary' : 'border-[1.5px] border-control',
              )}
            >
              {item.ok ? (
                <Icon as={Check} size={12} strokeWidth={3} className="text-primary-foreground" />
              ) : null}
            </View>
            <Text className="text-[13px] text-muted-foreground">{item.text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
