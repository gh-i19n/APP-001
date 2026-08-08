"use client";

import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn } from "@eventorch/ui/lib/utils";
import type { PackageDeliverable } from "../../../types/coordination-commercial";
import { DELIVERABLE_STATUS_LABELS, plannerLabel } from "../planner-language";

/** Turns an ISO date into a short human month/day/year, or null if absent. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

// One restrained text colour per deliverable state — no pills. Approved work
// reads success; changes-requested reads warning; work that is ready for the
// planner's review reads primary; everything still in progress stays quiet.
const STATUS_TONE: Record<string, string> = {
  ACCEPTED: "text-success",
  REJECTED: "text-warning",
  SUBMITTED: "text-primary",
  IN_PROGRESS: "text-foreground-muted",
  DEFINED: "text-foreground-muted",
  WAIVED: "text-foreground-muted",
};

export interface ServiceDeliverablesPanelProps {
  /** This service's deliverables (already filtered to the engagement). */
  readonly deliverables: readonly PackageDeliverable[];
}

/**
 * The read-only "what this service must produce" list. Each deliverable shows
 * its name, its current review state, the acceptance criteria that define
 * "done", and its due date. In this slice it is purely a status readout —
 * accepting or rejecting a deliverable is a later slice's guided flow — so it
 * takes no actions and owns no mutations, only projecting the deliverables the
 * caller passes in.
 */
export function ServiceDeliverablesPanel({ deliverables }: ServiceDeliverablesPanelProps) {
  return (
    <section>
      <div className={cn("flex items-center justify-between gap-3")}>
        <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>Deliverables</h3>
        <span className={cn("text-xs text-foreground-muted")}>
          {`${deliverables.length} defined`}
        </span>
      </div>

      {deliverables.length === 0 ? (
        <p className={cn("mt-2 max-w-2xl text-sm font-light text-foreground-muted")}>
          No deliverables have been defined for this service yet. Deliverables set out
          exactly what the provider must hand over and how it will be accepted.
        </p>
      ) : (
        <div className={cn("mt-3 space-y-2.5")}>
          {deliverables.map((deliverable) => {
            const due = formatDate(deliverable.dueDate);
            const accepted = formatDate(deliverable.acceptedAt);
            return (
              <div
                className={cn("rounded-xl bg-surface-subtle p-4 shadow-xs")}
                key={deliverable.id}
              >
                <div className={cn("flex items-baseline justify-between gap-3")}>
                  <p className={cn("m-0 min-w-0 text-sm font-semibold text-foreground")}>
                    {deliverable.name}
                  </p>
                  <span
                    className={cn(
                      "shrink-0 text-xs font-medium",
                      STATUS_TONE[deliverable.status] ?? "text-foreground-muted",
                    )}
                  >
                    {plannerLabel(DELIVERABLE_STATUS_LABELS, deliverable.status)}
                  </span>
                </div>

                {deliverable.description ? (
                  <p className={cn("m-0 mt-1.5 text-sm leading-relaxed text-foreground-muted")}>
                    {deliverable.description}
                  </p>
                ) : null}

                <p className={cn("m-0 mt-2 text-sm leading-relaxed text-foreground-muted")}>
                  <span className={cn("text-foreground")}>Accepted when: </span>
                  {deliverable.acceptanceCriteria}
                </p>

                <p className={cn("m-0 mt-2 text-xs text-foreground-muted")}>
                  <NumericText>
                    {accepted
                      ? `Accepted ${accepted}`
                      : due
                        ? `Due ${due}`
                        : "No due date set"}
                  </NumericText>
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
