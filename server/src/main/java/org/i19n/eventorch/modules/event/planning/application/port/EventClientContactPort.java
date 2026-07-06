package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;

import java.util.Optional;
import java.util.UUID;

public interface EventClientContactPort {
    Optional<EventClientContact> findByIdAndEventId(UUID id, UUID eventId);
}
