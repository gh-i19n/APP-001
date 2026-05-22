package org.i19n.eventorch.modules.event.application.plan;

import java.util.List;

public interface PlanningAgentGateway {

    String providerName();

    boolean available();

    PlanAgentInterpretation interpret(PlanningAgentPrompt prompt);

    PlanningAgentInsight advise(PlanningAgentPrompt prompt);

    record PlanningAgentPrompt(
        String userMessage,
        PlanAgentDraft draft,
        List<PlanAgentRecommendation> baselineServices,
        List<String> missingFields
    ) {}

    record PlanningAgentInsight(
        String reply,
        String nextQuestion,
        List<PlanAgentRecommendation> suggestedServices,
        List<String> budgetNotes,
        List<String> plannerQuestions
    ) {}
}
