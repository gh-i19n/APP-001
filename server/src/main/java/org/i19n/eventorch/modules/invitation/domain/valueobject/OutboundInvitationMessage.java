package org.i19n.eventorch.modules.invitation.domain.valueobject;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Pure value object passed to a {@link org.i19n.eventorch.modules.invitation.domain.port.MessagingGateway} when an invitation is sent.
 * Carries everything the adapter needs to render the outbound message — no behaviour.
 */
public record OutboundInvitationMessage(
    UUID invitationId,
    String token,
    String portalUrl,
    String providerName,
    String providerPhone,
    String serviceName,
    String eventName,
    LocalDate eventDate
) {}
