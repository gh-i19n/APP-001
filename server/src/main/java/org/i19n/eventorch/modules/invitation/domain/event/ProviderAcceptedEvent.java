package org.i19n.eventorch.modules.invitation.domain.event;

import java.util.UUID;

/**
 * Published after a {@link ProviderInvitation} transitions to {@link InvitationStatus#ACCEPTED}.
 * Listened to by the event module to flip the {@code Service} status to ASSIGNED.
 */
public record ProviderAcceptedEvent(UUID serviceId, UUID providerId, UUID invitationId) {}
