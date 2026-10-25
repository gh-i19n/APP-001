import * as React from "react";
import { cn } from "../lib/utils";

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
        "flex field-sizing-content min-h-32 w-full rounded-md border border-input px-3 py-2.5 text-sm text-foreground placeholder:text-foreground-muted aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/20 transition-[background-color,border-color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        variant === "surface"
          ? "bg-surface hover:border-border-strong"
          : "bg-surface-subtle hover:border-border-strong focus-visible:bg-surface",
        className,
      )}
      {...properties}
    />
  );
}

export { Textarea };
