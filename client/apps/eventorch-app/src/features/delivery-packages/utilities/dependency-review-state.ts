import type { CoordinationDependencySuggestionSet } from "@eventorch/api/contracts/coordination-commercial";

/** All surfaces describe the saved result, never infer success from AI_REVIEW alone. */
export function dependencyReviewState(
  result: CoordinationDependencySuggestionSet | null | undefined,
) {
  const outcome = result?.outcome;
  const needsRefresh =
    !result ||
    ["STALE", "REVIEW_UNAVAILABLE", "LEGACY_EMPTY", "NOT_CHECKED"].includes(
      outcome ?? "",
    );
  const hasProposals = !needsRefresh && Boolean(result?.suggestions.length);
  const title = !result
    ? "Loading the dependency review"
    : outcome === "STALE"
      ? "Dependency review needs updating"
      : outcome === "REVIEW_UNAVAILABLE"
        ? "Saved dependency review is unavailable"
        : outcome === "LEGACY_EMPTY"
          ? "The earlier check saved no proposals"
          : outcome === "NOT_CHECKED"
            ? "Check the current plan"
            : outcome === "VALIDATION_REJECTED"
              ? "No proposals passed the checks"
              : outcome === "NEEDS_CONTEXT"
                ? "Plan details need clarification"
                : outcome === "INSUFFICIENT_ITEMS"
                  ? "More work items are needed to propose links"
                  : hasProposals
                    ? `${result!.suggestions.length} proposed ${result!.suggestions.length === 1 ? "link is" : "links are"} ready for review`
                    : "Review completed without new proposals";
  const message =
    result?.outcome === "READY" && !hasProposals
      ? "These proposals are no longer available to add. Check the current plan again or review your saved links."
      : (result?.message ??
        (result
          ? "No additional proposals were saved. This does not establish that the event has no dependencies. Check again for an explained review."
          : "The saved review is being read. No dependency links are changed."));
  const tone: "info" | "warning" =
    needsRefresh ||
    outcome === "VALIDATION_REJECTED" ||
    outcome === "NEEDS_CONTEXT"
      ? "warning"
      : "info";
  return {
    title,
    message,
    tone,
    hasProposals,
    canApply: Boolean(result) && !needsRefresh,
  };
}

export const dependencyExclusionLabels: Readonly<Record<string, string>> = {
  INVALID_ITEM: "Incomplete candidate",
  INVALID_ENDPOINT: "References to unavailable or invalid work",
  MISSING_EXPLANATION: "Missing relationship explanation",
  UNSUPPORTED_EVIDENCE:
    "Evidence or preparation timing did not support the relationship",
  INVALID_RELATIONSHIP: "Unclear relationship type",
  ALREADY_SAVED: "Already present in your plan",
  DUPLICATE: "Repeated proposal",
  CYCLE: "Would create a circular dependency",
  REVIEW_LIMIT: "Over the maximum review size",
};
