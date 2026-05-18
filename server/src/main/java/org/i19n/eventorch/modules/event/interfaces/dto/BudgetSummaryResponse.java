package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.budget.BudgetSummary;

import java.math.BigDecimal;
import java.util.List;

public record BudgetSummaryResponse(
    BigDecimal totalPlanned,
    BigDecimal totalActual,
    BigDecimal totalVariance,
    List<BudgetLineResponse> lines
) {
    public static BudgetSummaryResponse from(BudgetSummary summary) {
        return new BudgetSummaryResponse(
            summary.getTotalPlanned(),
            summary.getTotalActual(),
            summary.getTotalVariance(),
            summary.getLines().stream().map(BudgetLineResponse::from).toList()
        );
    }
}
