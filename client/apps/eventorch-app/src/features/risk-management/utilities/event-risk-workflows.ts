import { feedback } from "@/infrastructure/services/feedback";

interface AiRiskSuggestionResult {
  readonly headlinesRefreshed: boolean;
  readonly candidateCount: number;
}

/** Starts the risk review after selected AI-suggested links have been saved. */
export function startRiskSuggestionsAfterDependenciesApplied(
  canManageRisks: boolean,
  suggestWithAi: () => Promise<AiRiskSuggestionResult>,
): void {
  if (!canManageRisks) {
    feedback.info(
      "Links are saved. Risk suggestions require risk-management access.",
    );
    return;
  }

  feedback.promise(suggestWithAi(), {
    loading: "Checking the saved links for related risks…",
    success: (result) => {
      if (result.candidateCount === 0) {
        return "No risk suggestions are waiting for review.";
      }
      return result.headlinesRefreshed
        ? `${result.candidateCount} risk ${result.candidateCount === 1 ? "suggestion is" : "suggestions are"} waiting for review.`
        : `Risk suggestions are ready. Some summaries still need review.`;
    },
    error:
      "Links are saved, but risk suggestions could not be prepared. Retry from Risks.",
  });
}
