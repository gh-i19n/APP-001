"use client";

import type { PlanningIssue } from "../../types/corporate-planning";
import {
  contradictionSummary,
  type ContradictionEntry,
} from "./brief-understanding-contradiction";

const FIELD_LABELS: Record<string, string> = {
  name: "Event name",
  startDate: "Start date",
  endDate: "End date",
  attendeeCount: "Attendee count",
  planningBudget: "Planning budget",
  venueName: "Venue",
  venueAddress: "Venue address",
  corporateClient: "Client",
  timezone: "Timezone",
  planningCurrency: "Currency",
  planningDeadline: "Planning deadline",
  description: "Description",
  leadPlannerName: "Lead planner",
};

const OPEN_STATUSES = new Set(["OPEN", "REOPENED", "ESCALATED"]);

/**
 * True for conflicts that offer the inline brief-vs-form decision on their
 * question card — an open disagreement on a canonical event field.
 */
export function isDecisionCardConflict(issue: PlanningIssue): boolean {
  return (
    OPEN_STATUSES.has(issue.status) &&
    issue.resolutionItemType === "CONFLICTING_INFORMATION" &&
    issue.fieldPath != null &&
    issue.fieldPath in FIELD_LABELS
  );
}

/** The event form's current value for a conflicted canonical field. */
export function conflictCurrentValue(
  overview: Record<string, unknown> | undefined,
  fieldPath: string | null,
): string | null {
  if (!overview || !fieldPath) return null;
  const key = fieldPath === "name" ? "eventName" : fieldPath;
  const value = overview[key];
  if (value == null || value === "") return null;
  return String(value);
}

export function ContradictionList({
  contradictions,
}: {
  readonly contradictions: readonly ContradictionEntry[];
}) {
  if (contradictions.length === 0) {
    return <p className="text-sm text-ink-4">No contradictions detected.</p>;
  }
  return (
    <div className="space-y-3">
      {contradictions.map((item, index) => (
        <div
          className="rounded-md border border-amber-500/20 bg-amber-500/5 px-3 py-2.5"
          key={index}
        >
          <p className="m-0 text-sm leading-relaxed text-ink">
            {contradictionSummary(item)}
          </p>
        </div>
      ))}
    </div>
  );
}
