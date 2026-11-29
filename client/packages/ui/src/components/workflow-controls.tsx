"use client";

import type * as React from "react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { Progress } from "../primitives/progress";
import { ScrollArea } from "../primitives/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "../primitives/toggle-group";

/** Labeled progress presentation for a workflow milestone or completion rate. */
export function ProgressSummary({
  label,
  value,
  valueText,
  className,
}: {
  readonly label: string;
  readonly value: number;
  readonly valueText?: ReactNode;
  readonly className?: string;
}) {
  const boundedValue = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-foreground-muted">
          {valueText ?? `${Math.round(boundedValue)}%`}
        </span>
      </div>
      <Progress aria-label={label} value={boundedValue} />
    </div>
  );
}

/** Compound segmented control for app-defined single or multiple choices. */
export function SegmentedControl({
  label = "Options",
  className,
  ...properties
}: React.ComponentProps<typeof ToggleGroup> & { readonly label?: string }) {
  return (
    <ToggleGroup
      aria-label={label}
      className={cn("flex flex-wrap gap-1", className)}
      {...properties}
    />
  );
}

/** Option for a SegmentedControl with a consistent minimum hit target. */
export function SegmentedControlOption({
  className,
  ...properties
}: React.ComponentProps<typeof ToggleGroupItem>) {
  return (
    <ToggleGroupItem className={cn("min-h-9", className)} {...properties} />
  );
}

/** Keyboard-focusable, labelled scrolling region for long records and option lists. */
export function ScrollableRegion({
  label = "Scrollable content",
  children,
  className,
  viewportClassName,
}: {
  readonly label?: string;
  readonly children: ReactNode;
  readonly className?: string;
  readonly viewportClassName?: string;
}) {
  return (
    <ScrollArea
      aria-label={label}
      className={cn("min-w-0", className)}
      viewportClassName={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        viewportClassName,
      )}
      tabIndex={0}
    >
      {children}
    </ScrollArea>
  );
}
