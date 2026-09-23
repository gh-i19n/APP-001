package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;

import java.util.Optional;
import java.util.List;
import java.util.UUID;

public interface ConversationPort {
    Optional<Conversation> findByOrganizationIdAndContextTypeAndContextId(
        UUID organizationId,
        String contextType,
        UUID contextId
    );

    /** Loads only conversations proven to belong to one delivery package. */
    List<Conversation> findByOrganizationIdAndEventIdAndDeliveryPackageId(
        UUID organizationId,
        UUID eventId,
        UUID deliveryPackageId
    );

    Conversation saveConversation(Conversation conversation);
}
