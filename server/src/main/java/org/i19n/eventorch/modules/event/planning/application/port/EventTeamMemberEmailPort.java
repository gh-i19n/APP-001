package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;

import java.util.UUID;

public interface EventTeamMemberEmailPort {

    void sendAddedToEventEmail(String email, Event event, String eventRole, UUID actorId);

    void sendRemovedFromEventEmail(String email, Event event, UUID actorId);
}
