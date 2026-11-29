import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

/** A quiet decorative backdrop that leaves panel content and actions readable. */
export function PatternedPanel({
  children,
  className,
  ...properties
}: ComponentProps<"div">) {
  return (
    <div
      className={cn("relative isolate overflow-hidden", className)}
      {...properties}
    >
      <span
        aria-hidden="true"
        className={cn(
          "eo-panel-pattern pointer-events-none absolute inset-y-0 right-0 w-2/3",
        )}
      />
      <div className={cn("relative")}>{children}</div>
    </div>
  );
}
