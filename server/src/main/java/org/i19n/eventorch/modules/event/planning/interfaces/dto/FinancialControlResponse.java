package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.FinancialControlService;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record FinancialControlResponse(
    UUID eventBudgetId,
    String currency,
    BigDecimal allocatedTotal,
    BigDecimal estimatedTotal,
    BigDecimal quotedTotal,
    BigDecimal committedTotal,
    BigDecimal invoicedTotal,
    BigDecimal paidTotal,
    BigDecimal outstandingTotal,
    BigDecimal variance,
    BigDecimal contingencyAmount,
    BigDecimal contingencyUsed,
    BigDecimal contingencyRemaining,
    List<FinancialControlService.FinancialRecordView> records,
    List<FinancialControlService.LineRollup> lineRollups,
    List<FinancialControlService.CategoryRollup> categoryRollups
) {
    public static FinancialControlResponse from(
        FinancialControlService.FinancialSnapshot snapshot
    ) {
        return new FinancialControlResponse(
            snapshot.eventBudgetId(), snapshot.currency(), snapshot.allocatedTotal(),
            snapshot.estimatedTotal(), snapshot.quotedTotal(), snapshot.committedTotal(),
            snapshot.invoicedTotal(), snapshot.paidTotal(), snapshot.outstandingTotal(),
            snapshot.variance(), snapshot.contingencyAmount(), snapshot.contingencyUsed(),
            snapshot.contingencyRemaining(), snapshot.records(), snapshot.lineRollups(),
            snapshot.categoryRollups()
        );
    }
}
