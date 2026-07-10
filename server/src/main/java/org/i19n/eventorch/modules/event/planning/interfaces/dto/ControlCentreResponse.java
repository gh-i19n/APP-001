package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.ControlCentreService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record ControlCentreResponse(
    List<ControlExceptionItem> exceptions,
    int criticalCount,
    int warningCount,
    FinancialSummary financials
) {
    public record ControlExceptionItem(
        String type,
        String severity,
        String title,
        String detail,
        String entityType,
        UUID entityId,
        UUID serviceId,
        LocalDate dueDate
    ) {}

    public record FinancialSummary(
        BigDecimal allocatedTotal,
        BigDecimal committedTotal,
        BigDecimal variance,
        String currency
    ) {}

    public static ControlCentreResponse from(ControlCentreService.ControlCentreData data) {
        List<ControlExceptionItem> items = data.report().exceptions().stream()
            .map(e -> new ControlExceptionItem(
                e.type(),
                e.severity().name(),
                e.title(),
                e.detail(),
                e.entityType(),
                e.entityId(),
                e.serviceId(),
                e.dueDate()
            ))
            .toList();
        ControlExceptionEvaluator.FinancialTotals totals = data.financials();
        return new ControlCentreResponse(
            items,
            data.report().criticalCount(),
            data.report().warningCount(),
            new FinancialSummary(
                totals.allocatedTotal(),
                totals.committedTotal(),
                totals.variance(),
                totals.currency()
            )
        );
    }
}
