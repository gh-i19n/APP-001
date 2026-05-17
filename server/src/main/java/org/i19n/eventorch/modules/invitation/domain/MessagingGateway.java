package org.i19n.eventorch.modules.invitation.domain;

/**
 * Outbound port. Implementations live in {@code infrastructure/} and are selected
 * by {@code eventorch.messaging.gateway} configuration property.
 */
public interface MessagingGateway {

    MessagingChannel channel();

    void send(OutboundInvitationMessage message);
}
