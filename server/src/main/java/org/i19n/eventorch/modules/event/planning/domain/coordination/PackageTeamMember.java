package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/**
 * Makes an event-team member part of one package's operating team. Child work
 * refers to this membership so event membership alone can never grant package
 * responsibility.
 */
@Entity
@Table(name = "package_team_members")
@Getter
@Setter
@NoArgsConstructor
public class PackageTeamMember extends BaseEntity {

    @Column(name = "delivery_package_id", nullable = false)
    private UUID deliveryPackageId;

    @Column(name = "team_member_id", nullable = false)
    private UUID teamMemberId;

    @Enumerated(EnumType.STRING)
    @Column(name = "authority_role", nullable = false, length = 30)
    private PackageTeamRole role;

    /** Explains what this person is expected to coordinate or contribute. */
    @Column(nullable = false, columnDefinition = "TEXT")
    private String responsibility;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "assigned_at", nullable = false)
    private Instant joinedAt;

    @Column(name = "ended_at")
    private Instant endedAt;
}
