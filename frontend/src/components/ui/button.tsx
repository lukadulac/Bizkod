import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';

// Shapes from the design: a 60 px dark CTA with a sand arrow badge, 52 px outline buttons,
// 44 px icon buttons and text links.
const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2 rounded-field',
    Platform.select({
      web: 'whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0',
    }),
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-primary shadow-lg shadow-ink/40 active:opacity-90',
          Platform.select({ web: 'hover:opacity-95' }),
        ),
        destructive: cn(
          'bg-destructive active:opacity-90',
          Platform.select({ web: 'hover:opacity-95' }),
        ),
        outline: cn(
          'border border-input bg-card active:bg-muted',
          Platform.select({ web: 'hover:bg-muted/60' }),
        ),
        secondary: cn(
          'bg-secondary active:bg-secondary/80',
          Platform.select({ web: 'hover:bg-secondary/80' }),
        ),
        ghost: cn('active:bg-muted', Platform.select({ web: 'hover:bg-muted/60' })),
        link: '',
      },
      size: {
        default: 'h-[52px] px-5',
        sm: 'h-10 rounded-tile px-4',
        lg: 'h-[60px] rounded-button px-6',
        // Primary CTA: label left, ButtonArrow badge right.
        cta: 'h-[60px] justify-between rounded-button pl-[22px] pr-2',
        icon: 'h-11 w-11 rounded-icon',
        link: 'h-auto min-h-[44px] px-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

const buttonTextVariants = cva(
  cn(
    'font-sans-semibold text-[14px] text-foreground',
    Platform.select({ web: 'pointer-events-none transition-colors' }),
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-destructive-foreground',
        outline: '',
        secondary: 'text-secondary-foreground',
        ghost: '',
        link: cn(
          'group-active:underline',
          Platform.select({ web: 'underline-offset-4 group-hover:underline' }),
        ),
      },
      size: {
        default: '',
        sm: '',
        lg: 'font-display text-[16px] tracking-[0.3px]',
        cta: 'font-display text-[16px] tracking-[0.3px]',
        icon: '',
        link: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(props.disabled && 'opacity-50', buttonVariants({ variant, size }), className)}
        role="button"
        {...props}
      />
    </TextClassContext.Provider>
  );
}

/** The sand square with an arrow at the end of a `size="cta"` Button. */
function ButtonArrow({ icon = ArrowRight, className }: { icon?: LucideIcon; className?: string }) {
  return (
    <View
      className={cn('h-11 w-11 items-center justify-center rounded-[13px] bg-accent', className)}
    >
      <Icon as={icon} size={18} className="text-accent-foreground" />
    </View>
  );
}

export { Button, ButtonArrow, buttonTextVariants, buttonVariants };
export type { ButtonProps };
