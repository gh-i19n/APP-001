package org.i19n.eventorch.shared;

import lombok.Getter;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

import java.util.Set;
import java.util.UUID;

/**
 * Per-request tenant state resolved from the access token: the active
 * organization, the user, and that membership's role + resolved claims.
 *
 * <p>
 * The claims here are informational (they mirror what was true when the
 * token was minted). Authorization beans must keep consulting
 * {@code MembershipService} — the database is the authority.
 */
@Component
@RequestScope
@Getter
public class TenantContext {

    private UUID organizationId;
    private UUID userId;
    private String userEmail;
    private String orgRole;
    private Set<String> claims = Set.of();

    public UUID getOrganizationId() {
        if (organizationId == null) {
            throw new IllegalStateException("Tenant context not resolved — no organization ID in request");
        }
        return organizationId;
    }

    /** Informational only — server-side authorization re-checks the database. */
    public boolean hasClaim(String claim) {
        return claims.contains(claim);
    }

    public void populate(
            UUID organizationId,
            UUID userId,
            String email,
            String orgRole,
            Set<String> claims) {
        this.organizationId = organizationId;
        this.userId = userId;
        this.userEmail = email;
        this.orgRole = orgRole;
        this.claims = claims != null ? Set.copyOf(claims) : Set.of();
    }
}
