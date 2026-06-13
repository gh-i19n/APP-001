package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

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
    BigDecimal allocatedTotal,
    BigDecimal unallocated,
    List<BudgetLineDto> lines,
    Instant createdAt,
    Instant updatedAt
) {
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
