import { cn } from "../lib/utils";
import * as React from "react";

/**
 * Provides the shared, visibly bounded surface for single-line form values.
 *
 * Both variants use the same 1px boundary. `inset` adds a subtle fill for dense
 * editing regions; `surface` remains white on the application canvas.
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
        "flex h-10 w-full min-w-0 rounded-md border border-input px-3 py-1.5 text-sm text-foreground " +
          "selection:bg-primary selection:text-primary-foreground placeholder:text-foreground-muted " +
          "transition-[background-color,border-color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent " +
          "file:text-sm file:font-medium focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 " +
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
        variant === "surface"
          ? "bg-surface hover:border-border-strong"
          : "bg-surface-subtle hover:border-border-strong focus-visible:bg-surface",
        "aria-invalid:border-danger aria-invalid:ring-danger/20",
        className,
      )}
      {...properties}
    />
  );
}

export { Input };
