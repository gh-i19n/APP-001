package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.i19n.eventorch.modules.event.application.command.GeneratePlanCommand;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;

import java.math.BigDecimal;

public record GeneratePlanRequest(
    @Min(1) @Max(1_000_000) Integer attendeeCount,
    PlanComplexity complexity,
    @DecimalMin("0.00") BigDecimal planningBudget,
    Boolean includeBudgetEstimates
) {

    public GeneratePlanCommand toCommand() {
        return new GeneratePlanCommand(attendeeCount, complexity, planningBudget, includeBudgetEstimates);
    }
}
