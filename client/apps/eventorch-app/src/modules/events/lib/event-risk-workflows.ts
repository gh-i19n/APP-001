import { feedback } from "@/lib/tools/feedback";

interface AiRiskSuggestionResult {
  readonly headlinesRefreshed: boolean;
}

/** Starts the risk review after a new dependency draft has been prepared. */
export function startRiskSuggestionsAfterDependencyDraft(
  canManageRisks: boolean,
  suggestWithAi: () => Promise<AiRiskSuggestionResult>,
): void {
  if (!canManageRisks) {
    feedback.info(
      "Dependency suggestions are ready. Risk suggestions require risk-management access.",
    );
    return;
  }

  feedback.promise(suggestWithAi(), {
    loading: "Suggesting related risks…",
    success: (result) =>
      result.headlinesRefreshed
        ? "AI risk suggestions are ready to review."
        : "AI risk suggestions are ready. Some summaries still need review.",
    error:
      "Dependency suggestions are ready. AI risk suggestions could not be prepared; retry from Risks.",
  });
}
