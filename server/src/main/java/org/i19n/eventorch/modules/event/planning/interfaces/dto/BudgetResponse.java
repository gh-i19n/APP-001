package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.application.BudgetService;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlAccountCalculator;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;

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
            result.lines().stream()
                .map(line -> fromLine(
                    line,
                    result.servicesByLineId().getOrDefault(line.getId(), List.of()),
                    result.decompositionsByLineId().get(line.getId())))
                .toList(),
            budget.getCreatedAt(), budget.getUpdatedAt()
        );
    }

    /**
     * Maps a line whose funding links are not being reported.
     *
     * Used by the add/update endpoints: a new line funds nothing yet, and an
     * edit changes the line's own fields rather than its links. Callers that
     * render the linked-service state must read the full budget instead, since
     * `linkedServices` is empty here by construction, not by fact.
     */
    public static BudgetLineDto fromLine(BudgetLine line) {
        return fromLine(line, List.of(), null);
    }

    /**
     * Maps one budget line, carrying the services it funds so the planner can
     * tell allocated-and-committed money from money that is not yet doing
     * anything. The caller supplies the services — this mapper never queries.
     */
    public static BudgetLineDto fromLine(
            BudgetLine line,
            List<ServiceRequirement> fundedServices,
            ControlAccountCalculator.LineDecomposition decomposition) {
        return new BudgetLineDto(
            line.getId(), line.getLabel(), line.getCategory(),
            line.getCapabilityType(), line.getWorkstreamId(),
            line.getAllocatedAmount(), line.getSortOrder(), line.getNotes(),
            fundedServices.stream()
                .map(service -> new LinkedServiceDto(
                    service.getId(), service.getServiceName(), service.getServiceCode()))
                .toList(),
            decomposition == null ? null : decomposition.committedToWorkPackages(),
            decomposition == null ? null : decomposition.planningPackage(),
            decomposition != null && decomposition.overAllocated(),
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
        List<LinkedServiceDto> linkedServices,
        /**
         * How much of this line its services are costed at, and what is left
         * undecomposed. The remainder is a planning package -- money committed to
         * the lane but not yet broken down, which is a normal mid-planning state
         * rather than an error. Negative when services have been costed past the
         * line, which is reported rather than clamped so the overrun is visible.
         */
        BigDecimal workPackageTotal,
        BigDecimal planningPackage,
        boolean overAllocated,
        Instant createdAt,
        Instant updatedAt
    ) {}

    /** The minimum a budget line needs to name the service it funds. */
    public record LinkedServiceDto(
        UUID id,
        String name,
        String code
    ) {}
}
