import { cn } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';

function Input({
  className,
  invalid = false,
  ...props
}: React.ComponentProps<typeof TextInput> &
  React.RefAttributes<TextInput> & {
    /** Red border for a field with a validation error. */
    invalid?: boolean;
  }) {
  return (
    <TextInput
      className={cn(
        // 52 px white field with a 15 px radius (design). Add pl-11 when a leading icon is overlaid.
        'flex h-[52px] w-full min-w-0 flex-row items-center rounded-field border border-input bg-card px-[14px] font-sans text-[15px] leading-5 text-foreground',
        invalid && 'border-destructive',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' }),
          ),
        Platform.select({
          web: cn(
            'outline-none transition-[color,box-shadow] selection:bg-primary selection:text-primary-foreground placeholder:text-placeholder',
            'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20',
          ),
          native: 'placeholder:text-placeholder',
        }),
        className,
      )}
      {...props}
    />
  );
}

export { Input };
