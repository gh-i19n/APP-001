package org.i19n.eventorch.modules.event.application.command;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.PlanComplexity;

@Getter
@RequiredArgsConstructor
public class GeneratePlanCommand {

    private final Integer attendeeCount;
    private final PlanComplexity complexity;
    private final Boolean includeBudgetEstimates;

    public PlanComplexity effectiveComplexity() {
        return complexity != null ? complexity : PlanComplexity.STANDARD;
    }

    public boolean shouldIncludeBudgetEstimates() {
        return Boolean.TRUE.equals(includeBudgetEstimates);
    }
}
