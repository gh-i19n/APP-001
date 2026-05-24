package org.i19n.eventorch.modules.invitation.domain.port;

import org.i19n.eventorch.modules.invitation.domain.enums.MessagingChannel;
import org.i19n.eventorch.modules.invitation.domain.valueobject.OutboundInvitationMessage;

/**
 * Outbound port. Implementations live in {@code infrastructure/} and are selected
 * by {@code eventorch.messaging.gateway} configuration property.
 */
public interface MessagingGateway {

    MessagingChannel channel();

    void send(OutboundInvitationMessage message);
}
