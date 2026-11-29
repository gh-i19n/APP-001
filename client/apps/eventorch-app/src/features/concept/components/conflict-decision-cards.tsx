"use client";

import type { PlanningIssue } from "@eventorch/api/contracts/corporate-planning";

const LEGACY_FIELD_PATHS: Record<string, string> = {
  name: "eventIdentity.eventName",
  attendeeCount: "audience.onsitePlanningCount",
  planningBudget: "budget.total",
  venueName: "venueAndSpaces.venueName",
  venueAddress: "venueAndSpaces.venueAddress",
  corporateClient: "eventIdentity.hostOrganisation",
  timezone: "eventIdentity.timezone",
  planningCurrency: "budget.currency",
  description: "objectives.primaryObjective",
};

const DECISION_STATUSES = new Set([
  "OPEN",
  "REOPENED",
  "ESCALATED",
  "ANSWERED",
  "RESOLVED",
]);

/**
 * The dedicated brief contradiction queue compares values from two versions
 * of the same source, including facts that do not project to Event details.
 */
export function isDecisionCardConflict(issue: PlanningIssue): boolean {
  return (
    DECISION_STATUSES.has(issue.status) &&
    issue.briefVersionContradiction === true &&
    issue.resolutionItemType === "CONFLICTING_INFORMATION" &&
    issue.fieldPath != null
  );
}

/** The current Understanding's value for a conflicted structured fact. */
export function conflictCurrentValue(
  understanding: Record<string, unknown> | undefined,
  fieldPath: string | null,
): string | null {
  if (!understanding || !fieldPath) return null;
  const path =
    fieldPath === "startDate" || fieldPath === "endDate"
      ? "eventIdentity.dates"
      : (LEGACY_FIELD_PATHS[fieldPath] ?? fieldPath);
  const value = path
    .split(".")
    .reduce<unknown>(
      (current, key) =>
        current && typeof current === "object"
          ? (current as Record<string, unknown>)[key]
          : null,
      understanding,
    );
  if (value == null || value === "") return null;
  if (Array.isArray(value) && fieldPath === "startDate")
    return String(value[0] ?? "") || null;
  if (Array.isArray(value) && fieldPath === "endDate")
    return String(value.at(-1) ?? "") || null;
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
