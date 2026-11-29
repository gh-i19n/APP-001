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
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliverableAcceptanceMethod;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Defines an inspectable package output whose acceptance is explicit and
 * independent from whether its supporting tasks happen to be complete.
 */
@Entity
@Table(name = "package_deliverables")
@Getter
@Setter
@NoArgsConstructor
public class PackageDeliverable extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "service_engagement_id")
    private UUID serviceEngagementId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "acceptance_criteria", nullable = false, columnDefinition = "TEXT")
    private String acceptanceCriteria;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PackageDeliverableStatus status = PackageDeliverableStatus.DEFINED;

    /** Package responsibility that owns preparation of this accepted output. */
    @Column(name = "owner_package_member_id")
    private UUID ownerPackageMemberId;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "accepted_by")
    private UUID acceptedBy;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    /**
     * Where this output sits on the event timeline. The profile shapes the
     * deemed-acceptance window: pre-event work is capped at event start so it
     * never silently auto-accepts after the event has already relied on it.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "timing_profile", nullable = false, length = 20)
    private PackageScheduleWindow timingProfile = PackageScheduleWindow.PRE_EVENT;

    /** Stamped when the deliverable enters SUBMITTED; starts the deemed clock. */
    @Column(name = "submitted_at")
    private Instant submittedAt;

    /** Optional provider-supplied link to the evidence being reviewed. */
    @Column(name = "submission_evidence_url", length = 2000)
    private String submissionEvidenceUrl;

    /** Optional provider note explaining what the submitted evidence contains. */
    @Column(name = "submission_note", columnDefinition = "TEXT")
    private String submissionNote;

    /**
     * When explicitly enabled, a SUBMITTED deliverable left untouched
     * auto-accepts once its window elapses. Set false to require an explicit
     * human sign-off for high-stakes work.
     */
    @Column(name = "deemed_acceptance_enabled", nullable = false)
    private boolean deemedAcceptanceEnabled = false;

    /** Tunable N: days from submission before deemed-acceptance (per profile). */
    @Column(name = "deemed_acceptance_days", nullable = false)
    private int deemedAcceptanceDays = 5;

    /** How this deliverable was accepted, once accepted; null until then. */
    @Enumerated(EnumType.STRING)
    @Column(name = "acceptance_method", length = 20)
    private DeliverableAcceptanceMethod acceptanceMethod;
}
