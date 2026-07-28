package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/**
 * Freezes the package portfolio and commercial position accepted at a
 * Coordination gate so later Control variance always has a stable baseline.
 */
@Entity
@Table(name = "commercial_baseline_versions")
@Getter
@Setter
@NoArgsConstructor
public class CommercialBaselineVersion extends BaseEntity {

    @Column(name = "coordination_plan_id", nullable = false)
    private UUID coordinationPlanId;

    @Column(name = "commercial_budget_id", nullable = false)
    private UUID commercialBudgetId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "approval_id")
    private UUID approvalId;

    @Column(name = "baselined_by", nullable = false)
    private UUID baselinedBy;

    @Column(name = "baselined_at", nullable = false)
    private Instant baselinedAt;
}

