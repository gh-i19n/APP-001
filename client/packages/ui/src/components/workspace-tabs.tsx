"use client";

import type * as React from "react";
import { cn } from "../lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../primitives/tabs";

/** Accessible tabbed workspace with consistent focus and panel containment. */
export function WorkspaceTabs({
  label = "Workspace sections",
  className,
  ...properties
}: React.ComponentProps<typeof Tabs> & { readonly label?: string }) {
  return (
    <Tabs
      aria-label={label}
      className={cn("min-w-0", className)}
      {...properties}
    />
  );
}

/** Shared tab strip with a bounded, scrollable layout on narrow screens. */
export function WorkspaceTabList({
  className,
  ...properties
}: React.ComponentProps<typeof TabsList>) {
  return (
    <TabsList
      className={cn("max-w-full overflow-x-auto", className)}
      {...properties}
    />
  );
}

/** Tab action with a stable minimum hit target. */
export function WorkspaceTab({
  className,
  ...properties
}: React.ComponentProps<typeof TabsTrigger>) {
  return <TabsTrigger className={cn("min-h-9", className)} {...properties} />;
}

/** Content region associated with a workspace tab. */
export function WorkspaceTabPanel({
  className,
  ...properties
}: React.ComponentProps<typeof TabsContent>) {
  return <TabsContent className={cn("min-w-0", className)} {...properties} />;
}
