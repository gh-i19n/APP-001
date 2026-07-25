"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { CatalogWorkstreamEntry } from "../../../types/corporate-planning";

interface AddWorkstreamFromCatalogDialogProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly workstreams: readonly CatalogWorkstreamEntry[];
  readonly isLoading?: boolean;
  readonly addingSlug?: string | null;
  readonly onAdd: (slug: string) => void;
}

/** Converts catalog priority into the same visual urgency language as service cards. */
function priorityClass(priority: string): string {
  if (priority === "CRITICAL") return "bg-risk";
  if (priority === "HIGH") return "bg-warn";
  if (priority === "MEDIUM") return "bg-accent";
  return "bg-ink-4";
}

/** Lets planners add a reusable delivery lane from the corporate catalog. */
export function AddWorkstreamFromCatalogDialog({
  open,
  onOpenChange,
  workstreams,
  isLoading = false,
  addingSlug = null,
  onAdd,
}: AddWorkstreamFromCatalogDialogProperties) {
  const availableWorkstreams = workstreams.filter(
    (workstream) => !workstream.active,
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add workstream from corporate catalog"
      className="max-w-4xl!"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-4">
            {isLoading
              ? "Loading catalog..."
              : `${availableWorkstreams.length} available`}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-lg border border-rule bg-eo-card p-4"
            >
              <span className="block h-4 w-2/3 rounded bg-rule animate-pulse" />
              <span className="mt-3 block h-3 w-full rounded bg-rule animate-pulse" />
              <span className="mt-2 block h-3 w-1/2 rounded bg-rule animate-pulse" />
            </div>
          ))}
        </div>
      ) : availableWorkstreams.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-rule bg-eo-card p-8 text-center">
          <span className="grid size-10 place-items-center rounded-full border border-rule bg-paper text-ink-4">
            <Icon name="Check" size={18} />
          </span>
          <p className="m-0 text-sm font-medium text-ink">
            All catalog workstreams have been added
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {availableWorkstreams.map((workstream) => {
            const adding = addingSlug === workstream.slug;
            return (
              <button
                key={workstream.slug}
                type="button"
                disabled={adding}
                onClick={() => onAdd(workstream.slug)}
                className={[
                  "group relative rounded-lg border p-4 text-left transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
                  "border-rule bg-eo-card text-ink hover:border-accent/40 hover:bg-paper",
                  adding ? "cursor-wait" : "",
                ].join(" ")}
              >
                <span
                  className={`absolute left-0 top-4 h-8 w-1 rounded-r ${priorityClass(workstream.priority)}`}
                />
                <div className="flex items-start justify-between gap-3 pl-2">
                  <div className="min-w-0">
                    <h3 className="m-0 text-sm font-semibold leading-snug">
                      {workstream.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-4">
                      {workstream.description || "Event delivery workstream"}
                    </p>
                  </div>
                  <span
                    className={[
                      "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium",
                      "border-rule bg-paper text-ink-4 group-hover:text-accent",
                    ].join(" ")}
                  >
                    <Icon name={adding ? "Loader" : "Plus"} size={12} />
                    {adding ? "Adding" : "Add"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 pl-2 text-xs text-ink-4">
                  <span>{workstream.ownerRole || "Owner TBD"}</span>
                  <span>/</span>
                  <span>
                    {workstream.responsibilities} responsibilities
                  </span>
                  <span>/</span>
                  <span>
                    {workstream.services} external services
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </AppDialog>
  );
}
