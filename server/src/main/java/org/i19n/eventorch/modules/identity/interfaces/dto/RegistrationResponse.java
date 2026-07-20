package org.i19n.eventorch.modules.identity.interfaces.dto;

import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.identity.domain.model.User;

import java.util.List;
import java.util.UUID;

/**
 * Auth payload for login, register, refresh, invite accept, and org switch.
 * Tokens are pinned to {@code activeOrganization}; {@code memberships} lists
 * every organization the user can switch to. {@code claims} are the resolved
 * org-level claims of the active membership — the frontend gates UI on these;
 * the server re-checks everything.
 */
public record RegistrationResponse(
    String accessToken,
    String refreshToken,
    long expiresIn,
    UserSummary user,
    OrganizationSummary activeOrganization,
    String orgRole,
    List<String> claims,
    List<MembershipSummary> memberships
) {
    public record UserSummary(
        UUID id,
        String email,
        String firstName,
        String lastName,
        /** Transitional alias of orgRole (active org) — remove once the frontend reads orgRole. */
        String role,
        boolean onboardingCompleted,
        String userType
    ) {
    }

    public record OrganizationSummary(UUID id, String name, String slug) {
    }

    public record MembershipSummary(UUID organizationId, String name, String slug, String orgRole) {
    }

    public static RegistrationResponse from(AuthenticationResult result) {
        User user = result.getUser();
        AuthenticationResult.MembershipView active = result.getActiveMembership();
        String orgRole = active.orgRole() != null ? active.orgRole().name() : null;
        return new RegistrationResponse(
            result.getAccessToken(),
            result.getRefreshToken(),
            result.getExpiresIn(),
            new UserSummary(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                orgRole,
                user.isOnboardingCompleted(),
                user.getUserType()
            ),
            new OrganizationSummary(
                active.organizationId(),
                active.organizationName(),
                active.organizationSlug()
            ),
            orgRole,
            OrgClaims.claimValuesFor(active.orgRole()),
            result.getMemberships().stream()
                .map(view -> new MembershipSummary(
                    view.organizationId(),
                    view.organizationName(),
                    view.organizationSlug(),
                    view.orgRole() != null ? view.orgRole().name() : null))
                .toList()
        );
    }
}
