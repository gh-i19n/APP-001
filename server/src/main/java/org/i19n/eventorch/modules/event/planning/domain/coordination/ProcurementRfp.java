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
import org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Owns the competitive procurement round for one package service need. */
@Entity
@Table(name = "procurement_rfps")
@Getter
@Setter
@NoArgsConstructor
public class ProcurementRfp extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "service_engagement_id", nullable = false)
    private UUID serviceEngagementId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String scope;

    @Column(name = "evaluation_criteria", nullable = false, columnDefinition = "TEXT")
    private String evaluationCriteria;

    @Column(name = "response_deadline")
    private LocalDate responseDeadline;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProcurementRfpStatus status = ProcurementRfpStatus.DRAFT;

    @Column(name = "issued_at")
    private Instant issuedAt;

    @Column(name = "awarded_at")
    private Instant awardedAt;

    @Column(name = "award_approved_by")
    private UUID awardApprovedBy;

    @Column(name = "award_approved_at")
    private Instant awardApprovedAt;

    @Column(name = "recommendation_return_reason", columnDefinition = "TEXT")
    private String recommendationReturnReason;

    @Column(name = "recommendation_returned_by")
    private UUID recommendationReturnedBy;

    @Column(name = "recommendation_returned_at")
    private Instant recommendationReturnedAt;

    @Column(nullable = false)
    private boolean active = true;
}
