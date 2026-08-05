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
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/**
 * Owns the event's package portfolio and the version of the executable
 * Coordination baseline, while the packages themselves remain independent
 * aggregates for safe concurrent work.
 */
@Entity
@Table(name = "coordination_plans")
@Getter
@Setter
@NoArgsConstructor
public class CoordinationPlan extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CoordinationPlanStatus status = CoordinationPlanStatus.DRAFT;

    @Column(name = "concept_baseline_version")
    private Integer conceptBaselineVersion;

    @Column(name = "latest_baseline_version", nullable = false)
    private int latestBaselineVersion;

    @Column(name = "activated_at")
    private Instant activatedAt;
}

