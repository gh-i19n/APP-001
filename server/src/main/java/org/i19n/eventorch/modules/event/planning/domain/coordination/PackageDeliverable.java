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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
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

    @Column(name = "owner_team_member_id")
    private UUID ownerTeamMemberId;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "accepted_by")
    private UUID acceptedBy;

    @Column(name = "accepted_at")
    private Instant acceptedAt;
}

