import type * as React from "react";
import { cn } from "../lib/utils";
import { Table, TableCell, TableHead, TableHeader } from "../primitives/table";

/** Responsive, keyboard-focusable table region for dense operational records. */
export function RecordTable({
  label = "Records table",
  className,
  containerClassName,
  children,
}: React.ComponentProps<typeof Table> & {
  readonly label?: string;
  readonly containerClassName?: string;
}) {
  return (
    <div
      aria-label={label}
      className={cn(
        "max-w-full overflow-x-auto rounded-lg border border-border bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        containerClassName,
      )}
      role="region"
      tabIndex={0}
    >
      <Table
        className={cn(
          "min-w-full [&_thead_tr]:border-b [&_thead_tr]:border-border/50 [&_tbody_tr]:border-b [&_tbody_tr]:border-border/50 [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-muted/30 [&_tbody_tr[data-state=selected]]:bg-muted/40 [&_tbody_tr:last-child]:border-0",
          className,
        )}
        containerClassName="overflow-visible rounded-none border-0 bg-transparent shadow-none"
      >
        {children}
      </Table>
    </div>
  );
}

export function RecordTableHeader(
  properties: React.ComponentProps<typeof TableHeader>,
) {
  return (
    <TableHeader
      className="sticky top-0 z-10 bg-surface-subtle"
      {...properties}
    />
  );
}

export function RecordTableHeading({
  className,
  ...properties
}: React.ComponentProps<typeof TableHead>) {
  return (
    <TableHead className={cn("whitespace-nowrap", className)} {...properties} />
  );
}

export function RecordTableCell({
  className,
  ...properties
}: React.ComponentProps<typeof TableCell>) {
  return (
    <TableCell className={cn("align-middle", className)} {...properties} />
  );
}
