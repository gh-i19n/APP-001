import { cn } from "../lib/utils";
import * as React from "react";

/**
 * Provides the shared, visibly bounded surface for single-line form values.
 *
 * `variant="inset"` (default) is the grey field for controls that sit inside a
 * surface (a card or dialog); `variant="surface"` is a white field for controls
 * that sit directly on the app background.
 */
function Input({
  className,
  type,
  variant = "inset",
  ...properties
}: React.ComponentProps<"input"> & { variant?: "surface" | "inset" }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "text-foreground file:text-foreground selection:bg-primary selection:text-primary-foreground placeholder:text-xs placeholder:text-muted " +
          "flex h-9 w-full min-w-0 rounded-lg px-3.5 py-1.5 text-sm shadow-none " +
          "transition-[color,box-shadow,background-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent " +
          "file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-primary " +
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        variant === "surface"
          ? "bg-surface hover:bg-surface-subtle focus-visible:bg-surface shadow-sm"
          : "bg-surface-subtle hover:bg-surface-hover focus-visible:bg-surface",
        "aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40",
        className,
      )}
      {...properties}
    />
  );
}

export { Input };
