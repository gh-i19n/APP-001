package org.i19n.eventorch.modules.invitation.domain.event;

import java.util.UUID;

/**
 * Published after a {@link ProviderInvitation} transitions to {@link InvitationStatus#DECLINED}.
 * Listened to by the event module to clear the provider from the Service.
 */
public record ProviderDeclinedEvent(UUID serviceId, UUID providerId, UUID invitationId) {}
