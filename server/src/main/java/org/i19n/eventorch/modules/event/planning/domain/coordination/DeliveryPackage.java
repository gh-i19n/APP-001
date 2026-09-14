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
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Represents one outcome that can be independently owned, funded, scheduled,
 * delivered, accepted, and closed during the event lifecycle.
 */
@Entity
@Table(name = "delivery_packages")
@Getter
@Setter
@NoArgsConstructor
public class DeliveryPackage extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "coordination_plan_id", nullable = false)
    private UUID coordinationPlanId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "package_code", nullable = false, length = 30)
    private String packageCode;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String outcome;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String scope;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_strategy", nullable = false, length = 30)
    private DeliveryStrategy deliveryStrategy = DeliveryStrategy.UNDECIDED;

    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_status", nullable = false, length = 30)
    private DeliveryPackageStatus lifecycleStatus = DeliveryPackageStatus.DRAFT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PackageHealth health = PackageHealth.ON_TRACK;

    /** Explains an at-risk or blocked delivery state to the accountable team. */
    @Column(name = "health_reason", columnDefinition = "TEXT")
    private String healthReason;

    /**
     * The outstanding review instructions from the Lead Planner. Kept on the
     * package so the Package Lead can recover the work even after dismissing
     * the notification that first delivered it.
     */
    @Column(name = "review_feedback", columnDefinition = "TEXT")
    private String reviewFeedback;

    @Enumerated(EnumType.STRING)
    @Column(name = "budget_treatment", nullable = false, length = 30)
    private PackageBudgetTreatment budgetTreatment = PackageBudgetTreatment.TO_BE_ESTIMATED;

    /** Optional reporting label; it never controls package creation or behavior. */
    @Column(name = "reporting_category", length = 120)
    private String reportingCategory;

    /** Records whether approved scope, a planner, or a governed change created the package. */
    @Column(name = "source_type", nullable = false, length = 30)
    private String sourceType;

    @Column(name = "source_reference", length = 255)
    private String sourceReference;

    @Column(name = "target_start_date")
    private LocalDate targetStartDate;

    @Column(name = "target_end_date")
    private LocalDate targetEndDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "schedule_window", nullable = false, length = 20)
    private PackageScheduleWindow scheduleWindow = PackageScheduleWindow.PRE_EVENT;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    @Column(nullable = false)
    private boolean active = true;
}
