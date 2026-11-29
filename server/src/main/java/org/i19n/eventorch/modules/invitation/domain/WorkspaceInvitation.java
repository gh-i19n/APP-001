package org.i19n.eventorch.modules.invitation.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspace_invitations")
@Getter
@Setter
@NoArgsConstructor
public class WorkspaceInvitation extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "invited_by_user_id")
    private UUID invitedByUserId;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(name = "display_name", length = 255)
    private String displayName;

    @Column(name = "event_role", nullable = false, length = 30)
    private String eventRole = "COLLABORATOR";

    /** Preserves a pending invitation's migrated legacy operational role. */
    @Column(name = "custom_role_id")
    private UUID customRoleId;

    @Column(nullable = false, length = 255, unique = true)
    private String token;

    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
}
