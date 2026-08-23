import { cn } from "../lib/utils";
import * as React from "react";

/**
 * Provides the shared, visibly bounded surface for multi-line form values.
 * `variant="inset"` is grey (inside a card or dialog); `variant="surface"` is
 * white (on the app background).
 */
function Textarea({
  className,
  variant = "inset",
  ...properties
}: React.ComponentProps<"textarea"> & { variant?: "surface" | "inset" }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "text-foreground placeholder:text-foreground-muted placeholder:text-sm placeholder:italic aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 flex field-sizing-content min-h-50 w-full rounded-lg px-3.5 py-2.5 text-sm shadow-sm transition-[color,box-shadow,background-color] outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        variant === "surface"
          ? "bg-surface hover:bg-surface-subtle focus-visible:bg-surface"
          : "bg-surface-subtle hover:bg-surface-hover focus-visible:bg-surface",
        className,
      )}
      {...properties}
    />
  );
}

export { Textarea };
