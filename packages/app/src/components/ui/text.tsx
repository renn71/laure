import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

// En Android el peso de una fuente propia no se elige con `fontWeight`: cada peso es su familia
// (font-sans-semibold, font-sans-bold…), definida en tailwind.config.js.
const textVariants = cva(
  cn(
    'text-foreground text-base font-sans',
    Platform.select({
      web: 'select-text',
    })
  ),
  {
    variants: {
      variant: {
        default: '',
        h1: 'font-sans-bold text-3xl leading-9 tracking-tight',
        h2: 'font-sans-bold text-2xl leading-8 tracking-tight',
        h3: 'font-sans-semibold text-xl leading-7',
        h4: 'font-sans-semibold text-lg leading-6',
        p: 'mt-3 leading-7',
        blockquote: 'border-border mt-4 border-l-2 pl-3 italic',
        code: 'bg-muted relative rounded px-[0.3rem] py-[0.2rem] font-mono-medium text-sm',
        lead: 'text-muted-foreground text-xl',
        large: 'font-sans-semibold text-lg',
        small: 'font-sans-medium text-sm leading-none',
        muted: 'text-muted-foreground text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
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
