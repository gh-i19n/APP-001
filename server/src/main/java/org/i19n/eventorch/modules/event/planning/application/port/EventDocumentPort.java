package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventDocumentPort {
    Optional<EventDocument> findById(UUID documentId);

    List<EventDocument> findByEventId(UUID eventId);

    EventDocument save(EventDocument document);
}
