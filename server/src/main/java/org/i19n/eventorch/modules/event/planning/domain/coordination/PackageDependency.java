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
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/**
 * Represents one package-to-package ordering rule in the Coordination graph.
 * Child tasks, deliverables, and service engagements explain the work, but the
 * package edge is a planned prerequisite that powers timeline and critical
 * path views. An active edge alone does not mean execution is blocked.
 */
@Entity
@Table(name = "package_dependencies")
@Getter
@Setter
@NoArgsConstructor
public class PackageDependency extends BaseEntity {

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

    @Column(name = "predecessor_package_id", nullable = false)
    private UUID predecessorPackageId;

    @Column(name = "successor_package_id", nullable = false)
    private UUID successorPackageId;

    /** Active predecessor-package member coordinating the enabling condition. */
    @Column(name = "owner_package_member_id")
    private UUID ownerPackageMemberId;

    @Enumerated(EnumType.STRING)
    @Column(name = "dependency_type", nullable = false, length = 2)
    private DependencyType dependencyType = DependencyType.FS;

    @Column(name = "lag_days", nullable = false)
    private int lagDays = 0;

    @Column(nullable = false)
    private boolean blocking = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority criticality = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PackageDependencyStatus status = PackageDependencyStatus.ACTIVE;

    @Column(columnDefinition = "TEXT")
    private String reason;

    /** Planner note recorded when the enabling handoff is confirmed complete. */
    @Column(name = "fulfillment_note", columnDefinition = "TEXT")
    private String fulfillmentNote;
}
