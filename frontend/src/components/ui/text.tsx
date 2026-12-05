import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

// Type scale from the design: Space Grotesk for headings and CTAs, Inter for everything else.
const textVariants = cva(
  cn(
    'font-sans text-[15px] leading-[22px] text-foreground',
    Platform.select({
      web: 'select-text',
    }),
  ),
  {
    variants: {
      variant: {
        default: '',
        h1: 'font-display text-[32px] leading-[34px] tracking-[-0.8px]',
        h2: 'font-display text-[21px] leading-[26px] tracking-[-0.3px]',
        h3: 'font-display text-[20px] leading-[24px] tracking-[-0.2px]',
        h4: 'font-display text-[16px] leading-[20px]',
        p: 'text-[15px] leading-[23px]',
        blockquote: 'border-l-2 border-border pl-3 italic',
        code: 'rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm',
        lead: 'text-[15px] leading-[22px] text-muted-foreground',
        large: 'font-sans-semibold text-[16px] leading-[22px]',
        small: 'text-[13px] leading-[18px]',
        muted: 'text-[13px] leading-[18px] text-muted-foreground',
        caption: 'text-[12px] leading-[16px] text-muted-foreground',
        label: 'font-sans-semibold text-[13px] leading-[18px]',
        overline:
          'font-display text-[12px] uppercase leading-[16px] tracking-[1.7px] text-muted-foreground',
        price: 'font-display text-[14px] leading-[18px]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  blockquote: Platform.select({ web: 'blockquote' as Role }),
  code: Platform.select({ web: 'code' as Role }),
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  h1: '1',
  h2: '2',
  h3: '3',
  h4: '4',
};

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      {...props}
    />
  );
}

export { Text, TextClassContext };
