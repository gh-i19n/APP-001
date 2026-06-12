"use client";

import type { ColumnDef } from "@eventorch/ui/lib/data-table";
import Link from "next/link";
import { DeleteEventDialog } from "../../components/delete-event-dialog";
import { getEventLifecyclePath } from "../../lib/event-routing";
import {
  eventTypeOptions,
  type EventApiListItem,
} from "../../types/orchestration";
import { formatDateRange } from "@eventorch/ui/lib/utils";

const statusPill: Record<string, string> = {
  PLANNING: "bg-info-tint border-transparent text-info",
  COORDINATION: "bg-warn-tint border-transparent text-warn",
  EXECUTION: "bg-risk-tint border-transparent text-risk",
  COMPLETED: "bg-ok-tint border-transparent text-ok",
  CANCELLED: "bg-paper-2 border-rule text-ink-4",
};

function getEventStatusLabel(status?: string | null) {
  switch (status) {
    case "PLANNING":
      return "Planning";
    case "COORDINATION":
      return "Coordination";
    case "EXECUTION":
      return "Execution";
    case "COMPLETED":
      return "Completed";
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
        className="block truncate font-semibold text-sm text-ink transition-colors hover:text-accent"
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
      <span className="block truncate text-ink-4">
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
    cell: ({ row }) => (
      <span
        className={`inline-flex h-6 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap ${
          statusPill[row.original.status ?? "CANCELLED"] ??
          "bg-paper-2 border-rule text-ink-4"
        }`}
      >
        {getEventStatusLabel(row.original.status)}
      </span>
    ),
  },
  {
    id: "dates",
    header: "Dates",
    accessorFn: (row) => `${row.startDate ?? ""}-${row.endDate ?? ""}`,
    cell: ({ row }) => (
      <span className="block whitespace-normal font-mono text-xs leading-snug text-ink-4">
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
          <div className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-rule">
            <span
              className="block h-full rounded-full bg-ink"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-xs text-ink-4">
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
