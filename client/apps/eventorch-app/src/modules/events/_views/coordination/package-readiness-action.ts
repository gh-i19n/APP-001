export type PackageReadinessCode =
  | "COST_ESTIMATES"
  | "ALLOCATION"
  | "OWNER"
  | "DELIVERY_APPROACH"
  | "BUDGET_TREATMENT"
  | "TARGET_DATE"
  | "OUTPUT"
  | "PROVIDER"
  | "OUTPUT_DEFINED"
  | "OUTPUT_OWNER"
  | "PROVIDER_SERVICE"
  | "DELIVERY_WORK"
  | "PROVIDER_COORDINATION"
  | "TASK_PLAN"
  | "DECISIONS"
  | "DEPENDENCIES"
  | "BLOCKERS";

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
): Pick<PackageReadinessCheck, "label" | "actionLabel" | "detail"> {
  if (check.code === "ALLOCATION" && !canManageCommercials) {
    return {
      label: "Package budget needs agreement",
      actionLabel: "Review package budget",
      detail:
        "Ask the Lead Planner or financial owner to agree the package spending limit before supplier requirements can be estimated.",
    };
  }

  return check;
}
