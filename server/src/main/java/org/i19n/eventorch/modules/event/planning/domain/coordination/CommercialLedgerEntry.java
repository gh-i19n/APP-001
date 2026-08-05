package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Stores one append-only commercial fact. Corrections reference the entry they
 * supersede instead of rewriting the historical amount the planner saw.
 */
@Entity
@Table(name = "commercial_ledger_entries")
@Getter
@Setter
@NoArgsConstructor
public class CommercialLedgerEntry extends BaseEntity {

    @Column(name = "commercial_budget_id", nullable = false)
    private UUID commercialBudgetId;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "package_allocation_id")
    private UUID packageAllocationId;

    @Column(name = "service_engagement_id")
    private UUID serviceEngagementId;

    @Column(name = "parent_entry_id")
    private UUID parentEntryId;

    @Column(name = "supersedes_entry_id")
    private UUID supersedesEntryId;

    @Enumerated(EnumType.STRING)
    @Column(name = "entry_type", nullable = false, length = 30)
    private CommercialLedgerEntryType entryType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CommercialLedgerStatus status;

    @Column(nullable = false, precision = 20, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 10)
    private String currency;

    @Column(length = 120)
    private String reference;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "effective_date")
    private LocalDate effectiveDate;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "approved_by")
    private UUID approvedBy;

    @Column(name = "approved_at")
    private Instant approvedAt;
}

