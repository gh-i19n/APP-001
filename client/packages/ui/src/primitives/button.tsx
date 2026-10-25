import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "../lib/utils";

const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent text-sm font-medium",
    "[&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
    "disabled:pointer-events-none disabled:border-border disabled:bg-surface-subtle disabled:text-foreground-muted",
  ),
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground",
        primary:
          "bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground",
        primaryOutline:
          "border-primary bg-background text-primary hover:bg-primary-subtle",
        accentOutline:
          "border-border bg-background text-primary hover:border-border-strong hover:bg-primary-subtle",
        destructive: "bg-danger text-danger-foreground hover:bg-danger-hover",
        destructiveOutline:
          "border-danger bg-background text-danger hover:bg-danger-subtle",
        subtle:
          "border-border bg-surface-subtle text-foreground hover:bg-surface-hover",
        loading:
          "bg-surface-subtle text-foreground-muted hover:bg-surface-hover opacity-50 hover:opacity-100 transition-opacity duration-500 ease-out",
        outline: "border-border bg-background hover:bg-surface-subtle",
        secondary:
          "border-border bg-surface-subtle text-foreground hover:bg-surface-hover",
        ghost: "hover:bg-surface-hover",
        link: "h-auto border-transparent px-0 text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5 py-2",
        sm: "h-8  px-3 text-xs",
        lg: "h-10 px-4",
        xl: "h-12  px-8",
        "2xl": "h-14  px-8",
        link: "h-9 px-0 py-2",
        icon: "size-9 p-0",
        circle: "size-9 rounded-full p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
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
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={reference}
        {...properties}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
