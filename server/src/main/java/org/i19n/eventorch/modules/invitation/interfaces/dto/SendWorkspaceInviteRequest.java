package org.i19n.eventorch.modules.invitation.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;

public record SendWorkspaceInviteRequest(
    @NotBlank @Email String email,
    String displayName,
    EventRole eventRole
) {
}
