"use client";

import * as React from "react";
import { cn } from "../lib/utils";

function Table({
  className,
  containerClassName,
  ...properties
}: React.ComponentProps<"table"> & { readonly containerClassName?: string }) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        "relative min-w-0 max-w-full overflow-x-auto rounded-xl border border-border/60 bg-surface shadow-none shadow-black/5",
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        className={cn("w-full max-w-full caption-bottom text-sm", className)}
        {...properties}
      />
    </div>
  );
}

function TableHeader({
  className,
  ...properties
}: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("bg-muted [&_tr]:border-border/50", className)}
      {...properties}
    />
  );
}

function TableBody({
  className,
  ...properties
}: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...properties}
    />
  );
}

function TableFooter({
  className,
  ...properties
}: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t border-border/50 bg-muted/30 font-medium [&>tr]:last:border-b-0",
        className,
      )}
      {...properties}
    />
  );
}

function TableRow({ className, ...properties }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border/50 transition-colors hover:bg-muted/30 data-[state=selected]:bg-muted/40",
        className,
      )}
      {...properties}
    />
  );
}

function TableHead({ className, ...properties }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-11 px-4 text-left align-middle text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-0.5",
        className,
      )}
      {...properties}
    />
  );
}

// Cells wrap by default. Forcing nowrap here made every table wider than its
// container and pushed the whole page into a horizontal scrollbar; a cell that
// genuinely must stay on one line (a date, a short code) opts in instead.
function TableCell({ className, ...properties }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-4 py-3.5 align-middle text-sm text-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-0.5",
        className,
      )}
      {...properties}
    />
  );
}

function TableCaption({
  className,
  ...properties
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-foreground-muted mt-4 text-sm", className)}
      {...properties}
    />
  );
}

export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
};
