"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useEventWorkItems,
  useUpdateWorkItem,
} from "../../hooks/use-collaboration";
import type { WorkItemDto } from "../../types/collaboration";

function LiveTaskRow({
  eventId,
  item,
  onError,
}: {
  readonly eventId: string;
  readonly item: WorkItemDto;
  readonly onError: (message: string) => void;
}) {
  const updateWorkItem = useUpdateWorkItem(eventId);
  const blocked = item.status === "BLOCKED";
  const adHoc = item.contextType === "AD_HOC";

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span
        aria-hidden
        className={`size-1.5 shrink-0 rounded-full ${
          blocked ? "bg-risk" : "bg-warn"
        }`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink">{item.title}</span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-5">
          {blocked ? (
            <Badge className="px-1.5 py-0" variant="dangerOutline">
              blocked
            </Badge>
          ) : null}
          {item.dueDate ? <span>due {item.dueDate}</span> : null}
        </span>
      </span>
      {adHoc ? (
        <Button
          disabled={updateWorkItem.isPending}
          onClick={() =>
            updateWorkItem.mutate(
              {
                workItemId: item.id,
                expectedVersion: item.version,
                status: "DONE",
              },
              {
                onError: (error) =>
                  onError(
                    getApiErrorMessage(error, "Unable to complete the task."),
                  ),
              },
            )
          }
          size="sm"
          type="button"
          variant="outline"
        >
          <Icon className="mr-1" name="Check" size={12} />
          Done
        </Button>
      ) : null}
    </li>
  );
}

/**
 * Live delivery work during the event: open Culmination-stage work items
 * with in-place completion. Refetches on an interval — first step toward
 * the real-time command centre.
 */
export function LiveTasksPanel({
  eventId,
}: {
  readonly eventId: string | undefined;
}) {
  const workItems = useEventWorkItems(eventId, "CULMINATION");
  const [error, setError] = useState<string | null>(null);
  const open = (workItems.data ?? []).filter((item) => item.status !== "DONE");

  return (
    <section className="mb-8 overflow-hidden rounded-xl border border-rule bg-eo-card">
      <div className="flex items-center justify-between border-b border-rule px-4 py-3">
        <p className="m-0 text-sm font-semibold text-ink">Live tasks</p>
        <span className="font-mono text-xs text-ink-5">{open.length} open</span>
      </div>
      {error ? (
        <p className="m-0 border-b border-rule px-4 py-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
      {open.length === 0 ? (
        <p className="m-0 px-4 py-5 text-center text-sm text-ink-4">
          No open delivery tasks — add event-day work from My Work with the
          Culmination stage.
        </p>
      ) : (
        <ul className="m-0 list-none divide-y divide-rule p-0">
          {open.map((item) => (
            <LiveTaskRow
              eventId={eventId!}
              item={item}
              key={item.id}
              onError={setError}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
