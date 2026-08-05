"use client";

import { cn } from "../lib/utils";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as React from "react";

function Tabs({
  className,
  ...properties
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      {...properties}
    />
  );
}

function TabsList({
  className,
  ...properties
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      // className={cn(
      //   "bg-surface-subtle text-foreground-muted inline-flex h-9 w-fit items-center justify-center rounded-lg p-1",
      //   className,
      className={cn(
        "inline-flex h-9 w-fit items-center justify-center border-b border-border", // Changed
        className,
      )}
      {...properties}
    />
  );
}

function TabsTrigger({
  className,
  ...properties
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      // className={cn(
      //   "data-[state=active]:bg-background dark:data-[state=active]:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 text-foreground dark:text-foreground-muted inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:shadow-sm [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
      //   className,
      className={cn(
        "text-foreground-muted data-[state=active]:text-primary inline-flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 border-transparent px-4 py-1 text-sm font-medium whitespace-nowrap transition-all focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-primary data-[state=inactive]:border-b-2 data-[state=inactive]:border-border [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4", // Changed
        className,
      )}
      {...properties}
    />
  );
}

function TabsContent({
  className,
  ...properties
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...properties}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
