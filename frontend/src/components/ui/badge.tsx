import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, View } from 'react-native';

// Small rounded-square tags (design): solid, soft green, status colors, and "glass" for use over
// photos and the dark header.
const badgeVariants = cva(
  cn(
    'group h-[30px] shrink-0 flex-row items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border border-transparent px-3',
    Platform.select({
      web: 'w-fit whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3',
    }),
  ),
  {
    variants: {
      variant: {
        default: 'bg-primary',
        secondary: 'bg-secondary',
        accent: 'bg-accent',
        positive: 'bg-positive',
        destructive: 'bg-destructive',
        outline: 'border-border bg-card',
        glass: 'border-white/40 bg-white/15',
        scrim: 'border-white/40 bg-ink/40',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

const badgeTextVariants = cva('font-sans-semibold text-[12px] tracking-[0.2px]', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      secondary: 'text-secondary-foreground',
      accent: 'text-accent-foreground',
      positive: 'text-foreground',
      destructive: 'text-destructive-foreground',
      outline: 'text-foreground',
      glass: 'text-white',
      scrim: 'text-white',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

type BadgeProps = React.ComponentProps<typeof View> &
  React.RefAttributes<View> & {
    asChild?: boolean;
  } & VariantProps<typeof badgeVariants>;

function Badge({ className, variant, asChild, ...props }: BadgeProps) {
  const Component = asChild ? Slot : View;
  return (
    <TextClassContext.Provider value={badgeTextVariants({ variant })}>
      <Component className={cn(badgeVariants({ variant }), className)} {...props} />
    </TextClassContext.Provider>
  );
}

export { Badge, badgeTextVariants, badgeVariants };
export type { BadgeProps };
