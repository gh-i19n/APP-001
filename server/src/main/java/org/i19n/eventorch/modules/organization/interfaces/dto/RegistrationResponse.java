package org.i19n.eventorch.modules.organization.interfaces.dto;

import org.i19n.eventorch.modules.organization.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.organization.domain.model.User;

import java.util.UUID;

public record RegistrationResponse(
    String accessToken,
    String refreshToken,
    long expiresIn,
    UserSummary user
) {
    public record UserSummary(
        UUID id,
        String email,
        String firstName,
        String lastName,
        String role,
        boolean onboardingCompleted,
        String userType
    ) {
    }

    public static RegistrationResponse from(
        User user,
        String accessToken,
        String refreshToken,
        long expiresIn
    ) {
        return new RegistrationResponse(
            accessToken,
            refreshToken,
            expiresIn,
            new UserSummary(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getRole(),
                user.isOnboardingCompleted(),
                user.getUserType()
            )
        );
    }

    public static RegistrationResponse from(AuthenticationResult result) {
        return from(
            result.getUser(),
            result.getAccessToken(),
            result.getRefreshToken(),
            result.getExpiresIn()
        );
    }
}
