package org.i19n.eventorch.modules.invitation.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record SendOrganizationInvitationRequest(
    @NotBlank @Email String email,
    @Pattern(regexp = "ORG_ADMIN|ORG_MEMBER") String orgRole
) {
}
