"use client";

import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";
import { flexRender, type Row } from "@tanstack/react-table";
import { TableCell, TableRow } from "../../components/table";

function DataTableRowCells<TData>({ row }: { readonly row: Row<TData> }) {
  return row
    .getVisibleCells()
    .map((cell) => (
      <TableCell key={cell.id}>
        {flexRender(cell.column.columnDef.cell, cell.getContext())}
      </TableCell>
    ));
}

export function DataTableStandardRow<TData>({
  row,
}: {
  readonly row: Row<TData>;
}) {
  return (
    <TableRow data-state={row.getIsSelected() ? "selected" : undefined}>
      <DataTableRowCells row={row} />
    </TableRow>
  );
}

export function DataTableSortableRow<TData>({
  row,
}: {
  readonly row: Row<TData>;
}) {
  const { isDragging, setNodeRef, transform, transition } = useSortable({
    id: row.id,
  });

  return (
    <TableRow
      className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80"
      data-dragging={isDragging}
      data-state={row.getIsSelected() ? "selected" : undefined}
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <DataTableRowCells row={row} />
    </TableRow>
  );
}
