package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetEstimateStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * The current, editable budget estimate for a plan — a Concept-stage advisory
 * artifact comparing the engine's bottom-up estimate against the planner's
 * given budget. One per plan. Approved figures are snapshotted immutably into
 * {@link BudgetEstimateVersion}; the given budget itself is never mutated here.
 */
@Entity
@Table(name = "budget_estimates")
@Getter
@Setter
@NoArgsConstructor
public class BudgetEstimate extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "plan_id", nullable = false, unique = true)
    private UUID planId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private BudgetEstimateStatus status = BudgetEstimateStatus.GENERATED;

    @Column(name = "draft_json", nullable = false, columnDefinition = "TEXT")
    private String draftJson;

    @Column(name = "given_budget_snapshot", precision = 20, scale = 2)
    private BigDecimal givenBudgetSnapshot;

    /**
     * The {@code updatedAt} of the Understanding of the Brief at the moment this
     * estimate was generated. If the brief has since changed, the estimate is
     * stale and the planner should regenerate.
     */
    @Column(name = "source_uob_updated_at")
    private Instant sourceUobUpdatedAt;

    @Column(name = "latest_version_number", nullable = false)
    private int latestVersionNumber;

    @Column(name = "latest_approved_version_id")
    private UUID latestApprovedVersionId;

    @Column(name = "generated_by")
    private UUID generatedBy;

    /**
     * The rate (e.g. 0.10 for 10%) used to compute the contingency reserve as
     * a share of the estimate's direct-cost subtotal. Persisted so a later
     * planner edit ({@code updateDraft}) can re-enforce the same floor without
     * the caller having to resupply it — contingency must never be silently
     * missing or under-funded, so the rate has to survive independently of any
     * single request.
     */
    @Column(name = "contingency_rate", precision = 5, scale = 4)
    private BigDecimal contingencyRate;

    @Column(name = "approved_by")
    private UUID approvedBy;
}
