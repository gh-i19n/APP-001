package org.i19n.eventorch.modules.organization.interfaces.dto;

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
    ) {
    }
}
