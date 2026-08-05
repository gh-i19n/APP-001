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

    /**
     * Runs {@code action} with the active organization temporarily set to
     * {@code organizationId}, restoring the previous value afterwards.
     *
     * <p>This exists for event listeners that react to <em>client-portal</em>
     * actions — a client approving a concept or confirming a brief through a
     * tokenised email link. Those requests carry no organization (the client is
     * an outsider, not an authenticated member), yet the reaction still has to
     * call organization-scoped application services. The reaction loads the
     * affected aggregate (which knows its own organization) and supplies that
     * organization here, so the downstream services resolve a tenant exactly as
     * an authenticated request would.
     *
     * <p>The previous value is always restored in a {@code finally} block, so a
     * temporary override can never leak into any later processing on the same
     * (request) thread. Safe to nest: an authenticated caller that already has
     * an organization gets it back once the action returns.
     */
    public void runAsOrganization(UUID organizationId, Runnable action) {
        UUID previous = this.organizationId;
        this.organizationId = organizationId;
        try {
            action.run();
        } finally {
            this.organizationId = previous;
        }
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
