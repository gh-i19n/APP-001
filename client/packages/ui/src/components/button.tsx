import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@eventorch/ui/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center rounded-md justify-center gap-2 whitespace-nowrap shadow text-sm cursor-pointer text-foreground ' +
    'font-medium transition-colors focus-visible:outline-none focus-visible:ring-1' +
    ' focus-visible:ring-ring disabled:pointer-events-none disabled:bg-muted disabled:border-muted disabled:text-gray disabled:shadow-none',
  {
    variants: {
      variant: {
        default: 'bg-default text-default-foreground shadow-none',
        primary:
          'bg-primary text-primary-foreground hover:bg-primary-75 hover:text-primary',
        primaryOutline:
          'border border-primary hover:bg-primary-50 text-primary bg-background shadow-none',
        accentOutline:
          'border border-border hover:bg-primary-50 text-primary bg-background shadow-none',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive-hover',
        destructiveOutline:
          'border border-danger-75 hover:bg-danger-50 text-danger bg-background shadow-none',
        subtle: 'bg-subtle text-subtle-foreground hover:bg-subtle-hover',
        loading:
          'bg-loading text-loading-foreground hover:bg-loading-hover opacity-50 hover:opacity-100 transition-opacity duration-500 ease-out',
        outline: 'border border-border shadow-none hover:bg-paper-2',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'shadow-none',
        link: 'text-link underline-offset-4 hover:underline shadow-none',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8  px-3 text-xs',
        lg: 'h-10  px-8',
        xl: 'h-12  px-8',
        '2xl': 'h-14  px-8',
        link: 'h-9 px-0 py-2',
        icon: 'px-2 py-2',
        circle: 'px-3 py-3 rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProperties
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/** Renders the shared token-backed action variants used throughout Eventorch. */
const Button = forwardRef<HTMLButtonElement, ButtonProperties>(
  ({ className, variant, size, asChild = false, ...properties }, reference) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={reference}
        {...properties}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
