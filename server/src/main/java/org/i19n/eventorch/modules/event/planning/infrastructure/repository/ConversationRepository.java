package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ConversationPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ConversationRepository extends JpaRepository<Conversation, UUID>, ConversationPort {
    @Override
    default Conversation saveConversation(Conversation conversation) {
        return save(conversation);
    }
}
