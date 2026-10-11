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
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute;
import org.i19n.eventorch.modules.event.planning.domain.enums.DirectBookingStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Represents one external provider relationship beneath a package, keeping
 * sourcing and provider delivery separate from package and financial state.
 */
@Entity
@Table(name = "service_engagements")
@Getter
@Setter
@NoArgsConstructor
public class ServiceEngagement extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String brief;

    /** Explicit service-level acceptance route when no separate output is handed over. */
    @Column(name = "completion_check", columnDefinition = "TEXT")
    private String completionCheck;

    @Enumerated(EnumType.STRING)
    @Column(name = "sourcing_route", nullable = false, length = 30)
    private ServiceSourcingRoute sourcingRoute = ServiceSourcingRoute.UNDECIDED;

    /** Recorded agreement or arrangement reference for a non-RFP route or contract. */
    @Column(name = "fulfilment_reference", columnDefinition = "TEXT")
    private String fulfilmentReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "direct_booking_status", nullable = false, length = 30)
    private DirectBookingStatus directBookingStatus = DirectBookingStatus.NONE;

    @Column(name = "direct_booking_provider_name", length = 255)
    private String directBookingProviderName;

    @Column(name = "direct_booking_amount", precision = 20, scale = 2)
    private BigDecimal directBookingAmount;

    @Column(name = "direct_booking_offer_document_id")
    private UUID directBookingOfferDocumentId;

    @Column(name = "direct_booking_agreement_document_id")
    private UUID directBookingAgreementDocumentId;

    @Column(name = "direct_booking_decision_reason", columnDefinition = "TEXT")
    private String directBookingDecisionReason;

    @Column(name = "direct_booking_reviewed_by")
    private UUID directBookingReviewedBy;

    @Column(name = "direct_booking_reviewed_at")
    private Instant directBookingReviewedAt;

    /** Planner's estimate for this provider service within the package ceiling. */
    @Column(name = "estimated_amount", precision = 20, scale = 2)
    private BigDecimal estimatedAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_status", nullable = false, length = 30)
    private ServiceEngagementStatus lifecycleStatus = ServiceEngagementStatus.NEED_IDENTIFIED;

    @Column(name = "provider_id")
    private UUID providerId;

    /** Internal package member accountable for coordinating this provider relationship. */
    @Column(name = "coordinator_package_member_id")
    private UUID coordinatorPackageMemberId;

    @Column(name = "selected_proposal_id")
    private UUID selectedProposalId;

    @Column(name = "target_delivery_date")
    private LocalDate targetDeliveryDate;

    /** Where this service work sits relative to the event. */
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
