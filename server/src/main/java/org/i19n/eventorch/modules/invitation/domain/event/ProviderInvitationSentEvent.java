package org.i19n.eventorch.modules.invitation.domain.event;

import java.util.UUID;

public record ProviderInvitationSentEvent(
    UUID serviceRequirementId,
    UUID providerId,
    UUID invitationId
) {}
