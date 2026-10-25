import type {
  EventRisk,
  EventRiskStatus,
  RiskPriority,
} from "@eventorch/api/contracts/event-risk";

export const riskPriorities: readonly RiskPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];

/** Counts current risks that still need review or management, excluding history. */
export function currentRiskCount(risks: readonly EventRisk[]): number {
  return risks.filter(
    (risk) => risk.status !== "CLOSED" && risk.status !== "DISMISSED",
  ).length;
}

export function riskQueueHeadline(risk: EventRisk): string {
  return risk.headline || "Summary pending — review the full risk";
}

export function riskStatusLabel(status: EventRiskStatus): string {
  return {
    CANDIDATE: "Needs review",
    ACTIVE: "In risk register",
    TREATING: "Treatment in progress",
    MONITORING: "Monitoring",
    ESCALATED: "Escalated",
    REALIZED: "Occurred",
    ACCEPTED: "Accepted",
    CLOSED: "Closed",
    DISMISSED: "Dismissed",
  }[status];
}

export function riskSourceLabel(risk: EventRisk): string {
  const labels: Readonly<Record<string, string>> = {
    AI_SUGGESTION: "AI suggestion",
    DEPENDENCY_GRAPH: "Dependency signal",
    DELIVERY_HEALTH: "Delivery signal",
    CONTROL_EXCEPTION: "Control signal",
  };
  return labels[risk.sourceKind ?? ""] ?? "Planner recorded";
}

export function riskDecisionChoices(
  risk: EventRisk,
  canAccept: boolean,
): EventRiskStatus[] {
  const choices: EventRiskStatus[] =
    risk.status === "CANDIDATE"
      ? ["ACTIVE", "DISMISSED"]
      : risk.status === "CLOSED" || risk.status === "DISMISSED"
        ? ["ACTIVE"]
        : risk.status === "REALIZED"
          ? ["CLOSED"]
          : risk.status === "ACCEPTED"
            ? ["ACTIVE", "CLOSED"]
            : [
                "TREATING",
                "MONITORING",
                "ESCALATED",
                "REALIZED",
                "CLOSED",
                ...(canAccept ? ["ACCEPTED" as const] : []),
              ];
  return choices.filter((choice) => choice !== risk.status);
}

export function riskDecisionLabel(
  status: EventRiskStatus,
  isCandidate: boolean,
): string {
  return {
    ACTIVE: isCandidate ? "Add to register" : "Reopen risk",
    DISMISSED: "Dismiss signal",
    TREATING: "Start treatment",
    MONITORING: "Monitor",
    ESCALATED: "Escalate",
    REALIZED: "Mark as occurred",
    ACCEPTED: "Accept residual risk",
    CLOSED: "Close risk",
    CANDIDATE: "Needs review",
  }[status];
}
