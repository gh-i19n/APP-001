package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.enums.FundingSource;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "financial_records")
@Getter
@Setter
@NoArgsConstructor
public class FinancialRecord extends BaseEntity {

    @Column(name = "event_budget_id", nullable = false)
    private UUID eventBudgetId;

    @Column(name = "budget_line_id", nullable = false)
    private UUID budgetLineId;

    @Column(name = "service_requirement_id")
    private UUID serviceRequirementId;

    @Column(name = "proposal_id")
    private UUID proposalId;

    @Column(name = "parent_record_id")
    private UUID parentRecordId;

    @Enumerated(EnumType.STRING)
    @Column(name = "record_type", nullable = false, length = 30)
    private FinancialRecordType recordType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private FinancialRecordStatus status;

    @Column(nullable = false, precision = 20, scale = 2)
    private BigDecimal amount;

    /** Meaningful on BUDGET_CHANGE records only; defaults to BUDGET. */
    @Enumerated(EnumType.STRING)
    @Column(name = "funding_source", nullable = false, length = 20)
    private FundingSource fundingSource = FundingSource.BUDGET;

    @Column(length = 120)
    private String reference;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "effective_date")
    private LocalDate effectiveDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "approved_by")
    private UUID approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;
}
