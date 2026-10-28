import type { ComponentProps, ReactNode } from "react";
import { Badge } from "../primitives/badge";
import { cn } from "../lib/utils";

/** Compact categorical label for non-status metadata. */
export function Tag({
  className,
  children,
  ...properties
}: ComponentProps<typeof Badge> & { readonly children: ReactNode }) {
  return (
    <Badge
      className={cn("rounded-full px-2.5 py-1 text-xs font-medium", className)}
      {...properties}
    >
      {children}
    </Badge>
  );
}
