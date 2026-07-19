package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.application.BudgetService;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record BudgetResponse(
    UUID id,
    UUID eventId,
    BigDecimal totalAmount,
    String currency,
    BudgetStatus status,
    String notes,
    BigDecimal contingencyAmount,
    BigDecimal allocatedTotal,
    BigDecimal subtotal,
    BigDecimal grandTotal,
    BigDecimal unallocated,
    List<BudgetLineDto> lines,
    Instant createdAt,
    Instant updatedAt
) {
    public static BudgetResponse from(BudgetService.BudgetWithLines result) {
        var budget = result.budget();
        BigDecimal allocatedTotal = result.lines().stream()
            .map(BudgetLine::getAllocatedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal contingency = budget.getContingencyAmount() == null
            ? BigDecimal.ZERO
            : budget.getContingencyAmount();
        return new BudgetResponse(
            budget.getId(), budget.getEventId(), budget.getTotalAmount(),
            budget.getCurrency(), budget.getStatus(), budget.getNotes(),
            budget.getContingencyAmount(),
            allocatedTotal,
            allocatedTotal,
            allocatedTotal.add(contingency),
            budget.getTotalAmount() == null
                ? null
                : budget.getTotalAmount().subtract(allocatedTotal),
            result.lines().stream().map(BudgetResponse::fromLine).toList(),
            budget.getCreatedAt(), budget.getUpdatedAt()
        );
    }

    public static BudgetLineDto fromLine(BudgetLine line) {
        return new BudgetLineDto(
            line.getId(), line.getLabel(), line.getCategory(),
            line.getCapabilityType(), line.getWorkstreamId(),
            line.getAllocatedAmount(), line.getSortOrder(), line.getNotes(),
            line.getCreatedAt(), line.getUpdatedAt()
        );
    }

    public record BudgetLineDto(
        UUID id,
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        int sortOrder,
        String notes,
        Instant createdAt,
        Instant updatedAt
    ) {}
}
