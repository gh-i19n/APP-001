export type RiskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type EventRiskStatus =
  | "CANDIDATE"
  | "ACTIVE"
  | "TREATING"
  | "MONITORING"
  | "ESCALATED"
  | "REALIZED"
  | "ACCEPTED"
  | "CLOSED"
  | "DISMISSED";

export interface EventRiskDecision {
  actorUserId: string;
  fromStatus: EventRiskStatus | null;
  toStatus: EventRiskStatus;
  reason: string;
  createdAt: string;
}

export interface EventRisk {
  id: string;
  version: number;
  risk: string;
  headline: string | null;
  likelihood: RiskPriority;
  impact: RiskPriority;
  mitigation: string | null;
  status: EventRiskStatus;
  sourceKind: string | null;
  sourceId: string | null;
  affectedPackageId: string | null;
  ownerUserId: string | null;
  evidence: string | null;
  triggerCondition: string | null;
  reviewDueDate: string | null;
  decisionReason: string | null;
  confidence: "LOW" | "MEDIUM" | "HIGH" | null;
  lastObservedAt: string | null;
  createdAt: string;
  linkedServiceIds: string[];
  decisions: EventRiskDecision[];
}

export interface EventRiskDraft {
  risk: string;
  headline: string | null;
  likelihood: RiskPriority;
  impact: RiskPriority;
  mitigation: string | null;
  ownerUserId: string | null;
  affectedPackageId: string | null;
  triggerCondition: string | null;
  reviewDueDate: string | null;
}
