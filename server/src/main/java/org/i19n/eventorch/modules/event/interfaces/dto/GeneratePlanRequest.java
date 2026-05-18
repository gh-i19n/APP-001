package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.i19n.eventorch.modules.event.application.command.GeneratePlanCommand;
import org.i19n.eventorch.modules.event.application.plan.PlanComplexity;

public record GeneratePlanRequest(
    @Min(1) @Max(1_000_000) Integer attendeeCount,
    PlanComplexity complexity,
    Boolean includeBudgetEstimates
) {

    public GeneratePlanCommand toCommand() {
        return new GeneratePlanCommand(attendeeCount, complexity, includeBudgetEstimates);
    }
}
