package org.i19n.eventorch.modules.event.application;

public record GeneratePlanCommand(
    Integer attendeeCount,
    PlanComplexity complexity,
    Boolean includeBudgetEstimates
) {

    public PlanComplexity effectiveComplexity() {
        return complexity != null ? complexity : PlanComplexity.STANDARD;
    }

    public boolean shouldIncludeBudgetEstimates() {
        return Boolean.TRUE.equals(includeBudgetEstimates);
    }
}
