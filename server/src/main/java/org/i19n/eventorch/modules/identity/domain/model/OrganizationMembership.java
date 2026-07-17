package org.i19n.eventorch.modules.identity.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/**
 * Links one identity ({@link User}) to one organization with an independent
 * per-org role. This is the tenancy boundary: a user's standing in one
 * organization never affects their standing in another. Unique per
 * (user, organization).
 */
@Entity
@Table(name = "organization_memberships")
@Getter
@Setter
@NoArgsConstructor
public class OrganizationMembership extends BaseEntity {

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "org_role", nullable = false, length = 20)
    private OrgRole orgRole = OrgRole.ORG_MEMBER;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MembershipStatus status = MembershipStatus.ACTIVE;

    public boolean isActive() {
        return status == MembershipStatus.ACTIVE;
    }
}
