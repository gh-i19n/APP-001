"use client";

import type { ReactElement, ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover";
import { cn } from "../lib/utils";

/** Anchored disclosure panel with shared focus, placement, and responsive sizing. */
export function PopoverPanel({
  trigger,
  children,
  align = "start",
  open,
  onOpenChange,
  contentClassName,
  sideOffset = 4,
}: {
  readonly trigger: ReactElement;
  readonly children: ReactNode;
  readonly align?: "start" | "center" | "end";
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly contentClassName?: string;
  readonly sideOffset?: number;
}) {
  return (
    <Popover onOpenChange={onOpenChange} open={open}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        className={cn("max-w-[calc(100vw-2rem)]", contentClassName)}
        sideOffset={sideOffset}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
