"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuLabel,
  ActionMenuSeparator,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";

export interface EventSwitcherItem {
  readonly id: string;
  readonly name: string;
  /** Secondary line under the name (e.g. event type). */
  readonly meta?: string;
  readonly isActive?: boolean;
}

export interface EventSwitcherProperties {
  /** Primary trigger label (e.g. client name). */
  readonly label: string;
  /** Secondary trigger label (e.g. event name). */
  readonly sublabel: string;
  /** Short badge text shown in the trigger (e.g. client initials). */
  readonly badge: string;
  readonly items: readonly EventSwitcherItem[];
  readonly onSelect: (id: string) => void;
  readonly onBrowseAll: () => void;
  readonly title?: string;
  readonly emptyLabel?: string;
  readonly browseLabel?: string;
  readonly className?: string;
}

/**
 * Editorial top-bar event switcher: a labelled trigger that opens a list of
 * selectable events plus a "browse all" action. Presentational — the host
 * supplies items, selection, and navigation handlers via props.
 */
export function EventSwitcher({
  label,
  sublabel,
  badge,
  items,
  onSelect,
  onBrowseAll,
  title = "Switch event",
  emptyLabel = "No events available",
  browseLabel = "Browse all events",
  className,
}: EventSwitcherProperties) {
  return (
    <ActionMenuRoot>
      <ActionMenuTrigger asChild>
        <button
          aria-label="Switch event"
          className={cn(
            "inline-flex h-10 max-w-72 items-center gap-2.5 rounded-lg border border-border bg-surface px-3 pr-2.5 text-left transition-colors hover:border-foreground-muted/50 hover:bg-surface-subtle",
            className,
          )}
          type="button"
        >
          <span className="grid place-items-center w-4.5 h-4.5 rounded-sm bg-primary-subtle border border-border text-primary font-mono text-xs font-semibold">
            {badge}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium leading-tight text-foreground">
              {label}
            </span>
            <span className="mt-0.5 block truncate text-xs leading-tight text-foreground-muted">
              {sublabel}
            </span>
          </span>
          <Icon
            className="shrink-0 text-foreground-muted"
            name="ChevronsUpDown"
            size={12}
          />
        </button>
      </ActionMenuTrigger>
      <ActionMenuContent align="start" className="w-72 flex flex-col">
        <ActionMenuLabel className="shrink-0">
          <span className="text-xs text-foreground-muted font-medium">
            {title}
          </span>
        </ActionMenuLabel>
        <ActionMenuSeparator className="shrink-0" />
        <div className="overflow-y-auto max-h-72">
          {items.length ? (
            items.map((item) => (
              <ActionMenuItem
                className={cn(
                  "min-h-11 cursor-pointer rounded-md px-3",
                  item.isActive ? "bg-primary-subtle/40" : "",
                )}
                key={item.id}
                onSelect={() => onSelect(item.id)}
              >
                <span className="flex flex-col min-w-0">
                  <span className="text-xs font-medium text-foreground truncate">
                    {item.name}
                  </span>
                  {item.meta ? (
                    <span className="text-xs text-foreground-muted truncate">
                      {item.meta}
                    </span>
                  ) : null}
                </span>
              </ActionMenuItem>
            ))
          ) : (
            <ActionMenuItem disabled>
              <span className="text-xs text-foreground-muted">
                {emptyLabel}
              </span>
            </ActionMenuItem>
          )}
        </div>
        <ActionMenuSeparator className="shrink-0" />
        <ActionMenuItem
          className="shrink-0 min-h-10 cursor-pointer rounded-md px-3"
          onSelect={onBrowseAll}
        >
          <span className="text-xs text-primary font-medium">
            {browseLabel}
          </span>
        </ActionMenuItem>
      </ActionMenuContent>
    </ActionMenuRoot>
  );
}
