import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export type Column<T> = {
  key: string;
  label: string;
  /** Relative width (flex-grow). Default 1. */
  flex?: number;
  render: (row: T) => ReactNode;
};

/** Below this width the table scrolls sideways instead of squeezing badges and buttons. */
const MIN_WIDTH = 960;

/** Plain table for the web admin console: a header row and one bordered row per item. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode;
}) {
  return (
    <ScrollView
      horizontal
      className="rounded-card border border-border bg-card"
      contentContainerClassName="min-w-full"
    >
      <View role="table" style={{ minWidth: MIN_WIDTH }} className="flex-1">
        <View role="row" className="flex-row gap-4 border-b border-border bg-muted px-5 py-3">
          {columns.map((c) => (
            <View key={c.key} role="columnheader" style={{ flex: c.flex ?? 1 }} className="min-w-0">
              <Text variant="overline">{c.label}</Text>
            </View>
          ))}
        </View>
        {rows.length === 0 && empty ? <View className="p-5">{empty}</View> : null}
        {rows.map((row, i) => (
          <View
            key={rowKey(row)}
            role="row"
            className={cn(
              'flex-row items-center gap-4 px-5 py-4',
              i < rows.length - 1 && 'border-b border-border',
            )}
          >
            {columns.map((c) => (
              <View key={c.key} role="cell" style={{ flex: c.flex ?? 1 }} className="min-w-0">
                {c.render(row)}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Two-line cell: main text and a caption under it. */
export function CellText({ title, caption }: { title: ReactNode; caption?: ReactNode }) {
  return (
    <View className="gap-0.5">
      <Text className="font-sans-semibold text-[14px]" numberOfLines={2}>
        {title}
      </Text>
      {caption ? (
        <Text variant="caption" numberOfLines={2}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
