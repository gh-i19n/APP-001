package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "budget_lines")
@Getter
@Setter
@NoArgsConstructor
public class BudgetLine extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_budget_id", nullable = false)
    private UUID eventBudgetId;

    @Column(nullable = false, length = 255)
    private String label;

    @Column(length = 100)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "capability_type", length = 60)
    private EventCapability capabilityType;

    @Column(name = "workstream_id")
    private UUID workstreamId;

    @Column(name = "allocated_amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal allocatedAmount = BigDecimal.ZERO;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Column(columnDefinition = "TEXT")
    private String notes;

    /**
     * Provenance of a line seeded by the estimate→budget bridge (the estimate
     * line's scopeReference, or its normalized label). Null for planner-created
     * lines. Makes the bridge idempotent: a re-run only imports refs that are
     * not present yet.
     */
    @Column(name = "source_estimate_ref", length = 255)
    private String sourceEstimateRef;
}
