package org.i19n.eventorch.modules.event.application.plan.model;

import java.util.List;

public record PlanAgentResponse(
    PlanAgentDraft draft,
    String reply,
    String nextQuestion,
    boolean readyForPlan,
    List<String> missingFields,
    List<PlanAgentRecommendation> recommendedServices,
    List<String> budgetNotes,
    List<String> plannerQuestions,
    String aiProvider
) {}
