"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { useUpdateWorkItem } from "../../hooks/use-collaboration";
import type { WorkItemDto } from "../../types/collaboration";

function stageLabel(stage: string | null): string {
  if (!stage) return "Unstaged";
  return stage.charAt(0) + stage.slice(1).toLowerCase();
}

/**
 * Detail panel for planner-authored (ad-hoc) work items. Completion carries
 * the item's version so a concurrent edit surfaces as a conflict instead of
 * a silent overwrite.
 */
export function AdHocWorkItemDetail({
  eventId,
  item,
}: {
  readonly eventId: string;
  readonly item: WorkItemDto;
}) {
  const updateWorkItem = useUpdateWorkItem(eventId);
  const [error, setError] = useState<string | null>(null);
  const done = item.status === "DONE";

  function setStatus(status: string) {
    setError(null);
    updateWorkItem.mutate(
      { workItemId: item.id, expectedVersion: item.version, status },
      {
        onError: (mutationError) =>
          setError(
            getApiErrorMessage(
              mutationError,
              "Unable to update the work item.",
            ),
          ),
      },
    );
  }

  return (
    <section className="rounded-xl border border-rule bg-eo-card p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold uppercase tracking-widest text-ink-5">
            Work item · {stageLabel(item.stage)}
          </p>
          <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
            {item.title}
          </h2>
        </div>
        <Badge variant={done ? "successOutline" : "warningOutline"}>
          {done ? "Done" : item.status.replaceAll("_", " ")}
        </Badge>
      </div>
      {item.description ? (
        <p className="m-0 mb-4 text-sm leading-relaxed text-ink-3">
          {item.description}
        </p>
      ) : null}
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-ink-4">
        {item.dueDate ? (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="Calendar" size={12} />
            Due {item.dueDate}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <Icon name="AlertCircle" size={12} />
          {item.priority.charAt(0) + item.priority.slice(1).toLowerCase()}{" "}
          priority
        </span>
      </div>
      {error ? <p className="m-0 mb-3 text-xs text-danger">{error}</p> : null}
      <div className="flex gap-2">
        {done ? (
          <Button
            disabled={updateWorkItem.isPending}
            onClick={() => setStatus("OPEN")}
            size="sm"
            type="button"
            variant="outline"
          >
            Reopen
          </Button>
        ) : (
          <Button
            disabled={updateWorkItem.isPending}
            onClick={() => setStatus("DONE")}
            size="sm"
            type="button"
            variant="primary"
          >
            <Icon className="mr-1.5" name="Check" size={13} />
            {updateWorkItem.isPending ? "Saving…" : "Mark complete"}
          </Button>
        )}
      </div>
    </section>
  );
}
