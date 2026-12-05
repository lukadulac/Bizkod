import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { IconTile } from '@/components/icon-tile';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A titled group of rows in one glass card with hairline dividers (Settings, Edit account). */
export function ListGroup({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const rows = Children.toArray(children);
  return (
    <View className={cn('gap-2', className)}>
      {title ? (
        <Text variant="overline" role="heading" className="mx-1">
          {title}
        </Text>
      ) : null}
      {/* The shadow sits outside the clipping view: iOS drops shadows on overflow-hidden views. */}
      <View className="rounded-card bg-glass shadow-md shadow-ink/10">
        <View className="overflow-hidden rounded-card">
          {rows.map((row, index) => (
            <Fragment key={index}>
              {index > 0 ? <View aria-hidden className="ml-[52px] h-px bg-muted" /> : null}
              {row}
            </Fragment>
          ))}
        </View>
      </View>
    </View>
  );
}

type ListRowProps = {
  icon?: LucideIcon;
  /** Replaces the icon with any element, e.g. a brand logo. */
  leading?: ReactNode;
  label: string;
  description?: string;
  /** Short value on the right, e.g. the current email. */
  value?: string;
  /** Replaces the value and chevron, e.g. a Switch. */
  trailing?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
};

/** One row: icon, label (and description), then a value with a chevron, or a custom control. */
export function ListRow({
  icon,
  leading,
  label,
  description,
  value,
  trailing,
  onPress,
  destructive,
}: ListRowProps) {
  const content = (
    <>
      {leading ? (
        <View className="h-[38px] w-6 items-center justify-center">{leading}</View>
      ) : icon ? (
        <IconTile icon={icon} iconClassName={destructive ? 'text-destructive' : undefined} />
      ) : null}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className={cn('font-sans-semibold text-[15px]', destructive && 'text-destructive')}>
          {label}
        </Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
      {trailing ?? (
        <>
          {value ? (
            <Text numberOfLines={1} className="max-w-[150px] text-[14px] text-muted-foreground">
              {value}
            </Text>
          ) : null}
          {onPress ? <Icon as={ChevronRight} size={18} className="text-sage" /> : null}
        </>
      )}
    </>
  );
  const rowClass = 'min-h-[60px] flex-row items-center gap-[14px] px-[14px] py-2';
  return onPress ? (
    <Pressable role="button" onPress={onPress} className={cn(rowClass, 'active:bg-muted/60')}>
      {content}
    </Pressable>
  ) : (
    <View className={rowClass}>{content}</View>
  );
}
