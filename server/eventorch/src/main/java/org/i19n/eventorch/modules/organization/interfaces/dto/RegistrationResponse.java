package org.i19n.eventorch.modules.organization.interfaces.dto;

import org.i19n.eventorch.modules.organization.domain.User;

public record RegistrationResponse(
    String accessToken,
    String refreshToken,
    long expiresIn,
    UserSummary user
) {
    public record UserSummary(
        String id,
        String email,
        String firstName,
        String lastName
    ) {}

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
                user.getId().toString(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName()
            )
        );
    }
}
