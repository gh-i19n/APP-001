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
  /** The catalog service this line funds. Null only for the contingency reserve. */
  readonly catalogServiceSlug: string | null;
  /** The UOB section that justified selecting this service. */
  readonly justifyingSection: string | null;
}

/** How a planner disposed of scope the catalog had no service for. */
export type UncataloguedResolution = "UNRESOLVED" | "MAPPED" | "ONE_OFF";

/**
 * Scope with no catalog service to fund it. Its money still counts toward the
 * estimated total — an unresolved item is a gap to close, not spend to ignore.
 */
export interface UncataloguedItem {
  readonly id: string;
  readonly label: string;
  readonly estimatedAmount: number | null;
  readonly rationale: string | null;
  readonly justifyingSection: string | null;
  readonly resolution: UncataloguedResolution;
  readonly mappedSlug: string | null;
  readonly oneOffWorkstream: string | null;
  readonly oneOffCapability: EventCapability | null;
}

/**
 * Turning one uncatalogued item into a service of its own.
 *
 * "ONE_OFF" is the only resolution the backend accepts — MAPPED is retired and
 * exists in the union solely so drafts saved under it still parse.
 */
export interface ResolveUncataloguedPayload {
  readonly resolution: "ONE_OFF";
  readonly oneOffWorkstream?: string | null;
  readonly oneOffCapability?: EventCapability | null;
}

export interface BudgetEstimateDraft {
  readonly lines: readonly BudgetEstimateLine[];
  readonly assumptions: readonly string[];
  readonly factorsConsidered: readonly string[];
  readonly overallConfidence: string | null;
  readonly currency: string | null;
  readonly uncatalogued: readonly UncataloguedItem[];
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

/**
 * A brief section carrying real content that no selected service answers.
 * Advisory — it never blocks acceptance, because a populated section can
 * legitimately yield no service (the client books their own rooms).
 */
export interface CoverageGap {
  readonly section: string;
  readonly question: string;
  readonly expectedServiceSlugs: readonly string[];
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
  /** Brief sections the estimate appears not to have acted on. Advisory. */
  readonly coverageGaps: readonly CoverageGap[];
  /** True when the Understanding of the Brief changed after this estimate was generated. */
  readonly sourceChanged: boolean;
  readonly updatedAt: string | null;
}
