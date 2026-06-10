package org.i19n.eventorch.modules.invitation.interfaces.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AcceptWorkspaceInviteRequest(
    @NotBlank String password,
    @Size(max = 100) String firstName,
    @Size(max = 100) String lastName
) {
}
