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

/** Lets planners add an existing corporate catalog workstream template to a plan. */
export function AddWorkstreamFromCatalogDialog({
  open,
  onOpenChange,
  workstreams,
  isLoading = false,
  addingSlug = null,
  onAdd,
}: AddWorkstreamFromCatalogDialogProperties) {
  const availableCount = workstreams.filter((workstream) => !workstream.active).length;

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add from catalog"
      className="max-w-4xl!"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-4">
            {isLoading
              ? "Loading catalog..."
              : `${availableCount} available of ${workstreams.length} total`}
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
      ) : workstreams.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-rule bg-eo-card p-8 text-center">
          <span className="grid size-10 place-items-center rounded-full border border-rule bg-paper text-ink-4">
            <Icon name="Search" size={18} />
          </span>
          <p className="m-0 text-sm font-medium text-ink">
            No catalog workstreams available
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {workstreams.map((workstream) => {
            const adding = addingSlug === workstream.slug;
            return (
              <button
                key={workstream.slug}
                type="button"
                disabled={workstream.active || adding}
                onClick={() => onAdd(workstream.slug)}
                className={[
                  "group relative rounded-lg border p-4 text-left transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
                  workstream.active
                    ? "cursor-default border-rule bg-paper-2 text-ink-4"
                    : "border-rule bg-eo-card text-ink hover:border-accent/40 hover:bg-paper",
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
                      {workstream.description || "Catalog workstream template"}
                    </p>
                  </div>
                  <span
                    className={[
                      "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium",
                      workstream.active
                        ? "border-ok/30 bg-ok/10 text-ok"
                        : "border-rule bg-paper text-ink-4 group-hover:text-accent",
                    ].join(" ")}
                  >
                    <Icon
                      name={workstream.active ? "Check" : adding ? "Loader" : "Plus"}
                      size={12}
                    />
                    {workstream.active ? "Added" : adding ? "Adding" : "Add"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 pl-2 text-xs text-ink-4">
                  <span>{workstream.ownerRole || "Owner TBD"}</span>
                  <span>/</span>
                  <span>
                    {workstream.activeServices} of {workstream.services} services active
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
