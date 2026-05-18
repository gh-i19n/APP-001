package org.i19n.eventorch.modules.invitation.domain.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Pure value object passed to a {@link MessagingGateway} when an invitation is sent.
 * Carries everything the adapter needs to render the outbound message — no behaviour.
 */
public record OutboundInvitationMessage(
    UUID invitationId,
    String token,
    String providerName,
    String providerPhone,
    String serviceName,
    String eventName,
    LocalDate eventDate
) {}
