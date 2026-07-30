import { cn } from "../lib/utils";
import * as React from "react";

/** Provides the shared, visibly bounded surface for multi-line form values. */
function Textarea({
  className,
  ...properties
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "text-foreground placeholder:text-ink-5 placeholder:text-sm placeholder:italic aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive flex field-sizing-content min-h-50 w-full rounded-lg border border-rule-2 bg-paper-2/40 px-3.5 py-2.5 text-sm shadow-none transition-[color,box-shadow] outline-none hover:border-accent/50 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/15 disabled:cursor-not-allowed disabled:bg-paper-2 disabled:opacity-60",
        className,
      )}
      {...properties}
    />
  );
}

export { Textarea };
