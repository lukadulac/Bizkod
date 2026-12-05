import { router } from 'expo-router';
import { Check, CreditCard, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { PaymentCard } from '@/api/marketplace-types';
import { Icon } from '@/components/ui/icon';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** The card to preselect: the default one, else the newest. */
export const defaultCardId = (cards: PaymentCard[] | undefined) =>
  (cards?.find((c) => c.isDefault) ?? cards?.[0])?.id ?? null;

export const cardLabel = (c: Pick<PaymentCard, 'brand' | 'last4'>) =>
  `${c.brand.charAt(0).toUpperCase()}${c.brand.slice(1)} •••• ${c.last4}`;

/** Radio list of saved cards plus "Add a card" (opens the add-card sheet). */
export function CardPicker({
  cards,
  value,
  onChange,
  label,
}: {
  cards: PaymentCard[];
  value: string | null;
  onChange: (id: string) => void;
  label?: string;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <Label>{label ?? t('cards.payWith')}</Label>
      <View role="radiogroup" className="gap-2">
        {cards.map((c) => {
          const active = c.id === value;
          return (
            <Pressable
              key={c.id}
              role="radio"
              aria-checked={active}
              onPress={() => onChange(c.id)}
              className={cn(
                'min-h-[60px] flex-row items-center gap-3 rounded-button border px-[14px]',
                active ? 'border-primary bg-card' : 'border-border bg-card',
              )}
            >
              <View className="h-[38px] w-[38px] items-center justify-center rounded-tile bg-secondary">
                <Icon as={CreditCard} size={18} />
              </View>
              <View className="flex-1">
                <Text className="font-sans-semibold text-[15px]">{cardLabel(c)}</Text>
                <Text variant="caption">
                  {t('cards.expires', {
                    date: `${String(c.expMonth).padStart(2, '0')}/${String(c.expYear).slice(-2)}`,
                  })}
                  {c.isDefault ? ` · ${t('cards.default')}` : ''}
                </Text>
              </View>
              <View
                className={cn(
                  'h-6 w-6 items-center justify-center rounded-lg',
                  active ? 'bg-primary' : 'border-[1.5px] border-control',
                )}
              >
                {active ? (
                  <Icon as={Check} size={14} strokeWidth={3} className="text-primary-foreground" />
                ) : null}
              </View>
            </Pressable>
          );
        })}
        <Pressable
          role="button"
          onPress={() => router.push('/cards/add')}
          className="min-h-[52px] flex-row items-center justify-center gap-2 rounded-button border border-dashed border-control active:bg-muted"
        >
          <Icon as={Plus} size={18} />
          <Text className="font-sans-semibold text-[14px]">{t('cards.add')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
