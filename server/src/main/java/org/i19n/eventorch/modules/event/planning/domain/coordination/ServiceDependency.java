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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/** A planner-owned handoff between two services in the same Coordination plan. */
@Entity
@Table(name = "service_dependencies")
@Getter
@Setter
@NoArgsConstructor
public class ServiceDependency extends BaseEntity {

    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    @Column(name = "handoff_details", columnDefinition = "jsonb")
    private DependencyHandoff handoff;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "coordination_plan_id", nullable = false)
    private UUID coordinationPlanId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "predecessor_service_id", nullable = false)
    private UUID predecessorServiceId;

    @Column(name = "successor_service_id", nullable = false)
    private UUID successorServiceId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PackageDependencyStatus status = PackageDependencyStatus.ACTIVE;

    @Column(nullable = false)
    private boolean blocking = true;

    @Column(columnDefinition = "TEXT")
    private String reason;
}
