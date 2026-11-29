package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/** Records successful event-role administration in the same transaction. */
@Entity
@Table(name = "event_role_change_audits")
@Getter
@Setter
@NoArgsConstructor
public class EventRoleChangeAudit extends BaseEntity {
    @Column(name = "event_id", nullable = false)
    private UUID eventId;
    @Column(name = "actor_user_id", nullable = false)
    private UUID actorUserId;
    @Column(name = "role_id", nullable = false)
    private UUID roleId;
    @Column(name = "team_member_id")
    private UUID teamMemberId;
    @Column(name = "resource_id")
    private UUID resourceId;
    @Column(nullable = false, length = 30)
    private String action;
    @Column(name = "permission_snapshot", nullable = false, length = 1000)
    private String permissionSnapshot;
}
