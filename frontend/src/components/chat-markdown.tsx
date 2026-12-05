import { Fragment } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';

type Block =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'bullet'; text: string; marker: string };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

/** Splits a reply into paragraphs, headings and list items, one per line. */
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    const heading = HEADING.exec(line);
    if (bullet) blocks.push({ kind: 'bullet', text: bullet[1] ?? '', marker: '•' });
    else if (numbered) {
      blocks.push({ kind: 'bullet', text: numbered[2] ?? '', marker: `${numbered[1]}.` });
    } else if (heading) blocks.push({ kind: 'heading', text: heading[1] ?? '' });
    else blocks.push({ kind: 'paragraph', text: line.trim() });
  }
  return blocks;
}

/** `**bold**` and `*italic*` / `_italic_` inside a line; anything else stays plain text. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={i} className="font-sans-semibold">
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (
          part.length > 2 &&
          ((part.startsWith('*') && part.endsWith('*')) ||
            (part.startsWith('_') && part.endsWith('_')))
        ) {
          return (
            <Text key={i} className="italic">
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

const BODY = 'text-[15px] leading-[23px] text-foreground';

/**
 * The small Markdown subset the assistant writes (bold, italics, lists, headings), rendered with
 * the app's text styles instead of showing the raw asterisks.
 */
export function ChatMarkdown({ text }: { text: string }) {
  return (
    <View className="gap-1.5">
      {toBlocks(text).map((block, i) =>
        block.kind === 'bullet' ? (
          <View key={i} className="flex-row gap-2 pl-0.5">
            <Text className={`${BODY} text-sage`}>{block.marker}</Text>
            <Text className={`${BODY} min-w-0 flex-1`}>
              <Inline text={block.text} />
            </Text>
          </View>
        ) : (
          <Text key={i} className={block.kind === 'heading' ? `${BODY} font-sans-semibold` : BODY}>
            <Inline text={block.text} />
          </Text>
        ),
      )}
    </View>
  );
}
