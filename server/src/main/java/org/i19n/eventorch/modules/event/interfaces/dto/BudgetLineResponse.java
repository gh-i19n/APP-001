package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.budget.BudgetLine;

import java.math.BigDecimal;
import java.util.UUID;

public record BudgetLineResponse(
    UUID serviceId,
    String serviceName,
    BigDecimal planned,
    BigDecimal actual,
    BigDecimal variance
) {
    public static BudgetLineResponse from(BudgetLine line) {
        return new BudgetLineResponse(
            line.getServiceId(),
            line.getServiceName(),
            line.getPlanned(),
            line.getActual(),
            line.getVariance()
        );
    }
}
