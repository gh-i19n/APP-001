package org.i19n.eventorch.modules.invitation.infrastructure;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.invitation.domain.enums.MessagingChannel;
import org.i19n.eventorch.modules.invitation.domain.port.MessagingGateway;
import org.i19n.eventorch.modules.invitation.domain.valueobject.OutboundInvitationMessage;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
/**
 * Dev-only adapter that records only that the logging channel was selected.
 * Invitation content, recipient details and capability URLs are not persisted.
 */
@Component
@ConditionalOnProperty(name = "eventorch.messaging.gateway", havingValue = "logging", matchIfMissing = true)
@Slf4j
public class LoggingMessagingGateway implements MessagingGateway {

    @Override
    public MessagingChannel channel() {
        return MessagingChannel.LOGGING;
    }

    @Override
    public void send(OutboundInvitationMessage message) {
        log.info("Provider invitation routed through the non-delivery logging channel.");
    }
}
