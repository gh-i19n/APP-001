package org.i19n.eventorch.modules.identity.interfaces.dto;

import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.User;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
        UUID id,
        String email,
        String firstName,
        String lastName,
        /** The caller's role in the ACTIVE organization (per-membership). */
        String role,
        boolean onboardingCompleted,
        String userType,
        Instant lastLoginAt,
        Instant createdAt,
        OrganizationSummary organization) {
    public record OrganizationSummary(UUID id, String name, String slug) {
    }

    public static UserProfileResponse from(User user, Organization org, String orgRole) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                orgRole,
                user.isOnboardingCompleted(),
                user.getUserType(),
                user.getLastLoginAt(),
                user.getCreatedAt(),
                new OrganizationSummary(org.getId(), org.getName(), org.getSlug()));
    }
}
