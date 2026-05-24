package org.i19n.eventorch.modules.event.application.plan.model;

public record PlanAgentFieldConfidence(
    Double eventType,
    Double location,
    Double attendeeCount,
    Double planningBudget,
    Double eventDate,
    Double complexity
) {
    public static PlanAgentFieldConfidence empty() {
        return new PlanAgentFieldConfidence(null, null, null, null, null, null);
    }
}
