package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * An immutable snapshot of a budget estimate taken when the planner approves
 * it. What the client sees in the Concept Approval package is always a stored
 * approved version, never a live draft.
 */
@Entity
@Table(name = "budget_estimate_versions")
@Getter
@Setter
@NoArgsConstructor
public class BudgetEstimateVersion extends BaseEntity {

    @Column(name = "estimate_id", nullable = false)
    private UUID estimateId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "given_budget_snapshot", precision = 20, scale = 2)
    private BigDecimal givenBudgetSnapshot;

    @Column(name = "approved_by", nullable = false)
    private UUID approvedBy;

    @Column(name = "approved_at", nullable = false)
    private Instant approvedAt;
}
