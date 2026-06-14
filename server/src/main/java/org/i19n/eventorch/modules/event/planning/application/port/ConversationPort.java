package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;

import java.util.Optional;
import java.util.UUID;

public interface ConversationPort {
    Optional<Conversation> findByOrganizationIdAndContextTypeAndContextId(
        UUID organizationId,
        String contextType,
        UUID contextId
    );

    Conversation saveConversation(Conversation conversation);
}
