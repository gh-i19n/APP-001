package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "event_custom_role_assignments")
@Getter
@Setter
@NoArgsConstructor
public class EventCustomRoleAssignment extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "role_id", nullable = false)
    private UUID roleId;

    @Column(name = "team_member_id", nullable = false)
    private UUID teamMemberId;

    /** Null only for an event-wide assignment. */
    @Column(name = "resource_id")
    private UUID resourceId;
}
