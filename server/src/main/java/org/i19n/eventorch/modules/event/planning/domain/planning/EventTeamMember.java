package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "event_team_members", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class EventTeamMember extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    /** Linked user account — null when the member is an external contact not yet in the system. */
    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(length = 255)
    private String email;

    /** Functional role label, e.g. "Programme Manager", "Venue Lead". */
    @Column(length = 100)
    private String role;

    @Enumerated(EnumType.STRING)
    @Column(name = "org_type", nullable = false, length = 20)
    private OrgType orgType = OrgType.INTERNAL;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TeamMemberLayer layer = TeamMemberLayer.PLANNING;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_role", nullable = false, length = 30)
    private EventRole eventRole = EventRole.COLLABORATOR;
}
