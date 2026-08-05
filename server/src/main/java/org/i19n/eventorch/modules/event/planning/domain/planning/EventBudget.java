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
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "event_budgets")
@Getter
@Setter
@NoArgsConstructor
public class EventBudget extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;

    @Column(name = "total_amount", precision = 20, scale = 2)
    private BigDecimal totalAmount;

    /** Reserve on top of the line subtotal; drawn down by CONTINGENCY budget changes. */
    @Column(name = "contingency_amount", precision = 20, scale = 2)
    private BigDecimal contingencyAmount;

    /**
     * Provenance of contingency merged in by the estimate bridge (see
     * BudgetEstimateBridgeService) — the same idempotency idiom as
     * {@link BudgetLine#getSourceEstimateRef()}, but for the reserve field
     * rather than a line, since an estimate's "Contingency" line is merged
     * into this field instead of becoming an ordinary budget line.
     */
    @Column(name = "contingency_source_estimate_ref", length = 255)
    private String contingencySourceEstimateRef;

    /**
     * How much of {@link #contingencyAmount} came from the imported estimate, as
     * opposed to the planner setting it by hand.
     *
     * Without this the bridge cannot tell the two apart, so re-importing a
     * regenerated estimate stacks its figure on top of the figure the previous
     * import already contributed. Knowing the estimate's portion makes a re-import
     * replace that portion and leave the planner's own reserve alone.
     */
    @Column(name = "contingency_from_estimate", precision = 20, scale = 2)
    private BigDecimal contingencyFromEstimate;

    @Column(nullable = false, length = 10)
    private String currency = "GBP";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BudgetStatus status = BudgetStatus.DRAFT;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "latest_version_number", nullable = false)
    private int latestVersionNumber = 0;

    @Column(name = "latest_approved_version_id")
    private UUID latestApprovedVersionId;
}
