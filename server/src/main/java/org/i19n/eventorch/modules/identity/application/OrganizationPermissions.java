package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Org-scoped SpEL authorization bean ({@code @organizationPerms.*}). All
 * checks resolve the caller's ACTIVE membership in the token's organization
 * through {@link MembershipService} — never a role string on the identity.
 */
@Component("organizationPerms")
@RequiredArgsConstructor
public class OrganizationPermissions {

    private final TenantContext tenantContext;
    private final MembershipService membershipService;

    public boolean isMember() {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        return membershipService.isMember(userId, tenantContext.getOrganizationId());
    }

    public boolean isAdmin() {
        return hasClaim(OrgClaims.OrgClaim.ORG_MEMBERS_MANAGE);
    }

    public boolean hasClaim(OrgClaims.OrgClaim claim) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        return membershipService.hasClaim(userId, tenantContext.getOrganizationId(), claim);
    }
}
