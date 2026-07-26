import type { EventCapability } from "./corporate-planning";

export type BudgetEstimateStatus = "DRAFT" | "GENERATED" | "APPROVED";

export type BudgetVarianceStatus = "UNDER" | "ON_TARGET" | "OVER" | "NO_BUDGET";

export interface BudgetEstimateLine {
  readonly label: string;
  readonly scopeReference: string | null;
  readonly capabilityType: EventCapability | null;
  readonly estimatedAmount: number | null;
  readonly rationale: string | null;
  readonly confidence: string | null;
}

export interface BudgetEstimateDraft {
  readonly lines: readonly BudgetEstimateLine[];
  readonly assumptions: readonly string[];
  readonly factorsConsidered: readonly string[];
  readonly overallConfidence: string | null;
  readonly currency: string | null;
}

export interface CapabilityBreakdown {
  readonly capabilityType: EventCapability | null;
  readonly amount: number | null;
  readonly shareOfTotal: number | null;
}

export interface BudgetEstimateAnalysis {
  readonly givenBudget: number | null;
  readonly estimatedTotal: number | null;
  readonly variance: number | null;
  readonly variancePercent: number | null;
  readonly status: BudgetVarianceStatus;
  readonly currency: string | null;
  readonly breakdown: readonly CapabilityBreakdown[];
  readonly overallConfidence: string | null;
  readonly factorsConsidered: readonly string[];
}

export interface BudgetEstimateResponse {
  readonly id: string;
  readonly planId: string;
  readonly eventId: string;
  readonly status: BudgetEstimateStatus;
  readonly latestVersionNumber: number;
  readonly hasApprovedVersion: boolean;
  readonly draft: BudgetEstimateDraft;
  readonly analysis: BudgetEstimateAnalysis | null;
  /** The rate (e.g. 0.10 for 10%) used to compute the mandatory contingency reserve. */
  readonly contingencyRate: number | null;
  /** True when the Understanding of the Brief changed after this estimate was generated. */
  readonly sourceChanged: boolean;
  readonly updatedAt: string | null;
}
