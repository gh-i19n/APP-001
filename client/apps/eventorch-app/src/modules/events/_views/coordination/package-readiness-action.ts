import type { PackageSubmissionCheckCode } from "../../types/coordination-commercial";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";

export type PackageReadinessCode =
  | PackageSubmissionCheckCode
  | "OUTPUT_DEFINED"
  | "OUTPUT_OWNER"
  | "SERVICE_OUTPUTS"
  | "PROVIDER_SERVICE"
  | "DELIVERY_WORK"
  | "PROVIDER_COORDINATION"
  | "TASK_PLAN"
  | "DECISIONS"
  | "DEPENDENCIES"

export interface PackageReadinessCheck {
  readonly code: PackageReadinessCode;
  readonly label: string;
  readonly actionLabel?: string;
  readonly complete: boolean;
  readonly detail: string;
}

/**
 * Keeps planning prompts honest about who can complete a commercial step.
 * Package Leads can prepare the package, but only a financial authority or
 * Lead Planner can set its spending limit.
 */
export function readinessActionCopy(
  check: PackageReadinessCheck,
  canManageCommercials: boolean,
  canManageDelivery = true,
): Pick<PackageReadinessCheck, "label" | "actionLabel" | "detail"> {
  if (check.code === "ALLOCATION" && !canManageCommercials) {
    return {
      label: "Package budget needs agreement",
      actionLabel: "Review package budget",
      detail:
        "Ask the Lead Planner or financial owner to agree the package spending limit before supplier requirements can be estimated.",
    };
  }

  if (check.code === "SERVICE_COMMITMENT" && !canManageDelivery) {
    return {
      label: "Provider terms need confirmation",
      actionLabel: "Contact the service coordinator",
      detail:
        "Ask the assigned service coordinator to confirm the provider arrangement and agreed terms before this package is submitted.",
    };
  }

  return check;
}

/**
 * True while a draft package still needs its spending limit agreed. Only a
 * financial authority or Lead Planner can close the ALLOCATION requirement,
 * so when this is open the Package Lead is blocked on them — a "waiting for
 * the Package Lead" notice would name the wrong blocker.
 */
export function needsCommercialAgreement(
  checks: readonly PackageReadinessCheck[],
  lifecycleStatus: string,
): boolean {
  return (
    lifecycleStatus === "DRAFT" &&
    checks.some((check) => check.code === "ALLOCATION" && !check.complete)
  );
}

/**
 * True when a planner-entered date falls outside the event window. Both the
 * form value and the event bounds are `yyyy-MM-dd`, so a plain string
 * comparison orders them correctly. Missing bounds mean "unknown", never
 * "outside" — the notice must not fire when the event dates aren't loaded.
 */
export function isOutsideEventWindow(
  date: string | null | undefined,
  eventStart: string | null | undefined,
  eventEnd: string | null | undefined,
): boolean {
  if (!date || !eventStart || !eventEnd) return false;
  return date < eventStart || date > eventEnd;
}

/** Formats one event-window bound for planner-facing copy. */
export function formatEventWindowDate(value: string): string {
  return formatViewerCalendarDate(value, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }) ?? value;
}
