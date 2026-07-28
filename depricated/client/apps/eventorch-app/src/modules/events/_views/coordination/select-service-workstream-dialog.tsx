"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventorchWorkstream } from "../dashboards/shared/design-types";

interface SelectServiceWorkstreamDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly workstreams: readonly EventorchWorkstream[];
  readonly onSelect: (workstream: EventorchWorkstream) => void;
}

/** Chooses the existing Master Plan lane that will receive an external service. */
export function SelectServiceWorkstreamDialog({
  open,
  onOpenChange,
  workstreams,
  onSelect,
}: SelectServiceWorkstreamDialogProps) {
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add external service"
      className="max-w-xl!"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="space-y-1">
        <p className="pb-3 text-sm text-ink-4">
          Choose the Master Plan workstream that owns this service.
        </p>
        {workstreams.length > 0 ? (
          workstreams.map((workstream) => (
            <button
              className="flex w-full items-center justify-between gap-4 border-b border-rule px-2 py-3 text-left last:border-b-0 hover:bg-paper-2"
              key={workstream.recordId}
              onClick={() => onSelect(workstream)}
              type="button"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">
                  {workstream.name}
                </span>
                <span className="mt-0.5 block whitespace-normal text-xs text-ink-4">
                  {workstream.description ?? "Delivery scope not yet defined."}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-xs text-ink-4">
                {workstream.services} service
                {workstream.services === 1 ? "" : "s"}
                <Icon name="ChevronRight" size={14} />
              </span>
            </button>
          ))
        ) : (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-ink">No workstreams yet</p>
            <p className="mt-1 text-sm text-ink-4">
              Create the delivery lane in Master Plan first.
            </p>
          </div>
        )}
      </div>
    </AppDialog>
  );
}
