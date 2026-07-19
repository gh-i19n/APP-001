package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * The serialized shape of a budget at a point in time: the payload of a
 * BUDGET approval's snapshotJson, and — once the approval is granted — of the
 * immutable {@code BudgetVersion} captured from it.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetSnapshotDocument(
        BigDecimal totalAmount,
        String currency,
        BigDecimal contingencyAmount,
        String notes,
        BigDecimal subtotal,
        BigDecimal grandTotal,
        List<SnapshotLine> lines,
        Instant capturedAt) {

    public BudgetSnapshotDocument {
        lines = lines != null ? List.copyOf(lines) : List.of();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SnapshotLine(
            String label,
            String category,
            EventCapability capabilityType,
            UUID workstreamId,
            BigDecimal allocatedAmount,
            int sortOrder) {
    }

    public static BudgetSnapshotDocument from(EventBudget budget, List<BudgetLine> lines) {
        BigDecimal subtotal = lines.stream()
            .map(BudgetLine::getAllocatedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal contingency = budget.getContingencyAmount() == null
            ? BigDecimal.ZERO
            : budget.getContingencyAmount();
        return new BudgetSnapshotDocument(
            budget.getTotalAmount(),
            budget.getCurrency(),
            budget.getContingencyAmount(),
            budget.getNotes(),
            subtotal,
            subtotal.add(contingency),
            lines.stream()
                .map(line -> new SnapshotLine(
                    line.getLabel(), line.getCategory(), line.getCapabilityType(),
                    line.getWorkstreamId(), line.getAllocatedAmount(), line.getSortOrder()))
                .toList(),
            Instant.now());
    }
}
