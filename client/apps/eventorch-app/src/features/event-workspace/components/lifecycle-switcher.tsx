"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import type { StageStepperItem } from "@eventorch/ui/components/stage-stepper";
import { cn } from "@eventorch/ui/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";
import Link from "next/link";

interface LifecycleSwitcherProperties {
  readonly items: readonly StageStepperItem[];
  readonly currentStageId: string;
}

const statusLabel: Record<StageStepperItem["status"], string> = {
  complete: "Complete",
  current: "In progress",
  ready: "Ready for review",
  upcoming: "Upcoming",
};

/**
 * Keeps all five lifecycle destinations available without permanently filling
 * the global header with a long progress diagram. The trigger shows the live
 * event stage; the menu reveals status and navigation only when requested.
 */
export function LifecycleSwitcher({
  items,
  currentStageId,
}: LifecycleSwitcherProperties) {
  const current = items.find((item) => item.id === currentStageId) ?? items[0];

  if (!current) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ActionButton
          type="button"
          ariaLabel="Open event lifecycle"
          className={cn(
            "h-9 gap-2 rounded-lg bg-surface-subtle px-2.5 text-foreground shadow-none",
            "hover:bg-surface-hover hover:text-foreground",
          )}
          size="sm"
          variant="ghost"
        >
          <span
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground",
            )}
          >
            {current.number}
          </span>
          <span className={cn("hidden text-sm font-semibold sm:inline")}>
            {current.label}
          </span>
          <span className={cn("text-xs font-medium text-foreground-muted")}>
            {current.number}/{items.length}
          </span>
          <Icon
            className={cn("text-foreground-muted")}
            name="ArrowSwapVertical"
            size={12}
          />
        </ActionButton>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className={cn("w-64 p-2")}>
        <DropdownMenuLabel
          className={cn(
            "px-2 pb-2 pt-1 text-xs font-semibold text-foreground-muted",
          )}
        >
          Event lifecycle
        </DropdownMenuLabel>
        {items.map((item) => {
          const active = item.id === currentStageId;
          const content = (
            <>
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg bg-surface-subtle text-xs font-semibold text-foreground-muted",
                  item.status === "complete" &&
                    "bg-success-subtle text-success",
                  active && "bg-primary text-primary-foreground",
                )}
              >
                {item.status === "complete" ? (
                  <Icon name="TickCircle" size={13} />
                ) : (
                  item.number
                )}
              </span>
              <span className={cn("min-w-0 flex-1")}>
                <span
                  className={cn(
                    "block truncate text-sm font-medium text-foreground",
                  )}
                >
                  {item.label}
                </span>
                <span
                  className={cn(
                    "block text-xs text-foreground-muted",
                    active && "text-primary",
                  )}
                >
                  {statusLabel[item.status]}
                </span>
              </span>
              {active ? (
                <Icon
                  className={cn("text-primary")}
                  name="TickCircle"
                  size={14}
                />
              ) : null}
            </>
          );

          return item.href ? (
            <DropdownMenuItem
              asChild
              className={cn(
                "min-h-12 cursor-pointer rounded-lg px-2 py-2",
                active && "bg-primary-subtle",
              )}
              key={item.id}
            >
              <Link href={item.href}>{content}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className={cn("min-h-12 rounded-lg px-2 py-2")}
              disabled
              key={item.id}
            >
              {content}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
