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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Records one internal choice needed to keep a delivery package moving. It is
 * not a Concept clarification: the package team owns and resolves it during
 * Coordination, while the retained outcome becomes package delivery history.
 */
@Entity
@Table(name = "package_decisions")
@Getter
@Setter
@NoArgsConstructor
public class PackageDecision extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "owner_package_member_id", nullable = false)
    private UUID ownerPackageMemberId;

    @Column(nullable = false, length = 240)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String context;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PackageDecisionStatus status = PackageDecisionStatus.OPEN;

    @Column(columnDefinition = "TEXT")
    private String resolution;

    @Column(name = "resolved_by")
    private UUID resolvedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;
}
