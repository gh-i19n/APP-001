"use client";


import { cn } from "@eventorch/ui/lib/utils";
import type { ColumnDef } from "@eventorch/ui/lib/data-table";
import Link from "next/link";
import { DeleteEventDialog } from "../../components/delete-event-dialog";
import { getEventLifecyclePath } from "../../lib/event-routing";
import {
  deriveCurrentStage,
  resolveStageStates,
  type EventStageSlug,
} from "../../lib/event-navigation";
import {
  eventTypeOptions,
  type EventApiListItem,
} from "../../types/orchestration";
import { formatDateRange } from "@eventorch/ui/lib/utils";

export type LifecycleStatus =
  | "CONCEPT"
  | "COORDINATION"
  | "CONTROL"
  | "CULMINATION"
  | "CLOSEOUT"
  | "CANCELLED";

export const statusPill: Record<LifecycleStatus, string> = {
  CONCEPT: "bg-primary-subtle border-transparent text-primary",
  COORDINATION: "bg-warning-subtle border-transparent text-warning",
  CONTROL: "bg-danger-subtle border-transparent text-danger",
  CULMINATION: "bg-primary-subtle border-transparent text-primary",
  CLOSEOUT: "bg-success-subtle border-transparent text-success",
  CANCELLED: "bg-surface-subtle border-border text-foreground-muted",
};

export function getEventLifecycleStatus(
  item: EventApiListItem,
): LifecycleStatus {
  if (item.status === "CANCELLED") return "CANCELLED";
  const stage = deriveCurrentStage(
    resolveStageStates(item.stageStates, item.status),
  );
  const map: Record<EventStageSlug, LifecycleStatus> = {
    concept: "CONCEPT",
    coordination: "COORDINATION",
    control: "CONTROL",
    culmination: "CULMINATION",
    closeout: "CLOSEOUT",
  };
  return map[stage];
}

export function getEventStatusLabel(status?: string | null) {
  switch (status) {
    case "CONCEPT":
      return "Concept";
    case "COORDINATION":
      return "Coordination";
    case "CONTROL":
      return "Control";
    case "CULMINATION":
      return "Culmination";
    case "CLOSEOUT":
      return "Closeout";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "\u2014";
  }
}

function displayName(name: string | null): string {
  if (name == null || name.trim().length === 0) return "Untitled event";
  if (name === "Drafting event\u2026") return "Untitled event";
  return name;
}

export const eventListColumns: ColumnDef<EventApiListItem>[] = [
  {
    accessorKey: "name",
    header: "Name",
    enableHiding: false,
    cell: ({ row }) => (
      <Link
        className="block truncate font-semibold text-sm text-foreground transition-colors hover:text-primary"
        href={getEventLifecyclePath(
          row.original.id,
          row.original.status ?? "PLANNING",
          row.original.slug,
        )}
      >
        {displayName(row.original.name)}
      </Link>
    ),
  },
  {
    accessorKey: "eventType",
    header: "Type",
    cell: ({ row }) => (
      <span className="block truncate text-foreground-muted">
        {row.original.eventType
          ? (eventTypeOptions.find(
              (option) => option.value === row.original.eventType,
            )?.label ?? row.original.eventType)
          : "\u2014"}
      </span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = getEventLifecycleStatus(row.original);
      return (
        <span
          className={cn("inline-flex h-6 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", statusPill[status])}
        >
          {getEventStatusLabel(status)}
        </span>
      );
    },
  },
  {
    id: "dates",
    header: "Dates",
    accessorFn: (row) => `${row.startDate ?? ""}-${row.endDate ?? ""}`,
    cell: ({ row }) => (
      <span className="block whitespace-normal font-mono text-xs leading-snug text-foreground-muted">
        {formatDateRange(row.original.startDate, row.original.endDate)}
      </span>
    ),
  },
  {
    id: "services",
    header: "Services",
    accessorFn: (row) => row.totalServices,
    cell: ({ row }) => {
      const progress =
        row.original.totalServices > 0
          ? Math.round(
              (row.original.completedServices / row.original.totalServices) *
                100,
            )
          : 0;

      return (
        <div className="flex min-w-0 items-center gap-2">
          <div className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-border">
            <span
              className="block h-full rounded-full bg-foreground"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-xs text-foreground-muted">
            {row.original.completedServices}/{row.original.totalServices}
          </span>
        </div>
      );
    },
  },
  {
    id: "actions",
    header: () => null,
    enableHiding: false,
    enableSorting: false,
    cell: ({ row }) => (
      <div className="text-right">
        <DeleteEventDialog
          eventId={row.original.id}
          eventName={displayName(row.original.name)}
          status={row.original.status ?? "PLANNING"}
        />
      </div>
    ),
  },
];
