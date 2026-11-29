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
@Table(name = "organization_invitations")
@Getter
@Setter
@NoArgsConstructor
public class OrganizationInvitation extends BaseEntity {

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "invited_by_user_id")
    private UUID invitedByUserId;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(name = "org_role", nullable = false, length = 20)
    private String orgRole = "ORG_MEMBER";

    @Column(nullable = false, length = 255, unique = true)
    private String token;

    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "delivery_status", nullable = false, length = 20)
    private String deliveryStatus = "NOT_CONFIGURED";

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
}
