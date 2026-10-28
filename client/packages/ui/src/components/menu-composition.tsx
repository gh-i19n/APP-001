"use client";

import type { ReactNode } from "react";
import type * as React from "react";
import { cn } from "../lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../primitives/dropdown-menu";

/** Root for a keyboard-navigable set of contextual actions. */
export function ActionMenuRoot(
  properties: React.ComponentProps<typeof DropdownMenu>,
) {
  return <DropdownMenu {...properties} />;
}

/** Trigger slot shared by contextual action menus. */
export function ActionMenuTrigger({
  className,
  ...properties
}: React.ComponentProps<typeof DropdownMenuTrigger>) {
  return (
    <DropdownMenuTrigger
      className={cn("shrink-0", className)}
      {...properties}
    />
  );
}

/** Anchored menu surface with a standard offset, width, and stacking order. */
export function ActionMenuContent({
  align = "end",
  sideOffset = 4,
  className,
  ...properties
}: React.ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      align={align}
      className={cn("z-50 min-w-40", className)}
      sideOffset={sideOffset}
      {...properties}
    />
  );
}

/** Menu action with an optional icon and a standard destructive treatment. */
export function ActionMenuItem({
  className,
  children,
  icon,
  destructive = false,
  variant,
  ...properties
}: React.ComponentProps<typeof DropdownMenuItem> & {
  readonly icon?: ReactNode;
  readonly destructive?: boolean;
}) {
  return (
    <DropdownMenuItem
      className={cn("min-h-9 gap-2", className)}
      {...properties}
      variant={destructive ? "destructive" : variant}
    >
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      {children}
    </DropdownMenuItem>
  );
}

/** Groups actions that act on the same record or workflow. */
export function ActionMenuGroup(
  properties: React.ComponentProps<typeof DropdownMenuGroup>,
) {
  return <DropdownMenuGroup {...properties} />;
}

/** Menu heading that labels the actions that follow. */
export function ActionMenuLabel(
  properties: React.ComponentProps<typeof DropdownMenuLabel>,
) {
  return <DropdownMenuLabel {...properties} />;
}

/** Menu divider for separate action groups. */
export function ActionMenuSeparator(
  properties: React.ComponentProps<typeof DropdownMenuSeparator>,
) {
  return <DropdownMenuSeparator {...properties} />;
}
