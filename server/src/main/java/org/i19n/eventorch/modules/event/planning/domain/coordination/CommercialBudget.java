package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialBudgetStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Holds the event's executable commercial authority. Detailed financial state
 * is projected from allocations and ledger entries rather than duplicated here.
 */
@Entity
@Table(name = "commercial_budgets")
@Getter
@Setter
@NoArgsConstructor
public class CommercialBudget extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;

    @Column(nullable = false, length = 10)
    private String currency;

    @Column(name = "authorised_amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal authorisedAmount = BigDecimal.ZERO;

    @Column(name = "contingency_amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal contingencyAmount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CommercialBudgetStatus status = CommercialBudgetStatus.DRAFT;

    @Column(name = "latest_baseline_version", nullable = false)
    private int latestBaselineVersion;
}

