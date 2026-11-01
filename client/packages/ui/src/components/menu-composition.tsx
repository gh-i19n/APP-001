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

type ActionMenuItemProperties = Omit<
  React.ComponentProps<typeof DropdownMenuItem>,
  "asChild" | "children"
> &
  (
    | {
        readonly asChild: true;
        readonly children: React.ReactElement;
        readonly icon?: never;
        readonly destructive?: boolean;
      }
    | {
        readonly asChild?: false;
        readonly children?: ReactNode;
        readonly icon?: ReactNode;
        readonly destructive?: boolean;
      }
  );

/**
 * Menu action with an optional icon and a standard destructive treatment.
 * In `asChild` mode, the caller supplies one complete interactive element.
 */
export function ActionMenuItem({
  className,
  children,
  icon,
  destructive = false,
  variant,
  asChild = false,
  ...properties
}: ActionMenuItemProperties) {
  const content = asChild ? (
    children
  ) : (
    <>
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      {children}
    </>
  );

  return (
    <DropdownMenuItem
      className={cn("min-h-9 gap-2", className)}
      asChild={asChild}
      {...properties}
      variant={destructive ? "destructive" : variant}
    >
      {content}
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
