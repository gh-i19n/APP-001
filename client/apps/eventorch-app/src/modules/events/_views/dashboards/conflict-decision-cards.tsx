"use client";

import type { PlanningIssue } from "../../types/corporate-planning";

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

const DECISION_STATUSES = new Set([
  "OPEN",
  "REOPENED",
  "ESCALATED",
  "ANSWERED",
  "RESOLVED",
]);

/**
 * True for canonical event-field conflicts while unresolved, awaiting planner
 * approval, or resolved, so post-resolution actions can stay domain-specific.
 */
export function isDecisionCardConflict(issue: PlanningIssue): boolean {
  return (
    DECISION_STATUSES.has(issue.status) &&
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
