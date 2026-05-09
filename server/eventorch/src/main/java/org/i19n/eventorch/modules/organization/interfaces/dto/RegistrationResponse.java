package org.i19n.eventorch.modules.organization.interfaces.dto;

import org.i19n.eventorch.modules.organization.domain.User;
import org.i19n.eventorch.shared.infrastructure.JsonWebTokenService;

import java.util.UUID;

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
        JsonWebTokenService tokenService,
        UUID organizationId
    ) {
        String accessToken = tokenService.generateAccessToken(
            user.getId(), organizationId, user.getEmail(), user.getRole()
        );
        String refreshToken = tokenService.generateRefreshToken(user.getId());

        return new RegistrationResponse(
            accessToken,
            refreshToken,
            900,
            new UserSummary(
                user.getId().toString(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName()
            )
        );
    }
}
