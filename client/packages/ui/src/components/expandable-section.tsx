"use client";

import type * as React from "react";
import { cn } from "../lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../primitives/collapsible";

/** Controlled, single-section disclosure for optional or secondary content. */
export function ExpandableSection({
  className,
  ...properties
}: React.ComponentProps<typeof Collapsible>) {
  return <Collapsible className={cn("min-w-0", className)} {...properties} />;
}

/** Shared trigger for an independent expandable section. */
export function ExpandableSectionTrigger({
  className,
  ...properties
}: React.ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      className={cn("inline-flex min-h-10 items-center", className)}
      {...properties}
    />
  );
}

/** Shared content wrapper for an independent expandable section. */
export function ExpandableSectionContent({
  className,
  ...properties
}: React.ComponentProps<typeof CollapsibleContent>) {
  return (
    <CollapsibleContent className={cn("min-w-0", className)} {...properties} />
  );
}
