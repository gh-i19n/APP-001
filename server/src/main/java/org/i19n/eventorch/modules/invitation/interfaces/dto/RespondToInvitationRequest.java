package org.i19n.eventorch.modules.invitation.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.invitation.application.InvitationDecision;

public record RespondToInvitationRequest(
    @NotNull InvitationDecision decision
) {}
