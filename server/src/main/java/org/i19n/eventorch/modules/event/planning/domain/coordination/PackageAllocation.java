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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Reserves authorised commercial capacity for one package. Commitments and
 * payments remain ledger facts and are never edited onto this allocation.
 */
@Entity
@Table(name = "package_allocations")
@Getter
@Setter
@NoArgsConstructor
public class PackageAllocation extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "commercial_budget_id", nullable = false)
    private UUID commercialBudgetId;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(nullable = false, length = 255)
    private String label;

    @Enumerated(EnumType.STRING)
    @Column(name = "funding_treatment", nullable = false, length = 30)
    private PackageBudgetTreatment fundingTreatment;

    @Column(nullable = false, precision = 20, scale = 2)
    private BigDecimal amount;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false)
    private boolean active = true;
}

