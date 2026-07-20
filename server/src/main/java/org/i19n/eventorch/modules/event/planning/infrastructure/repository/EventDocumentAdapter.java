package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.EventDocumentPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class EventDocumentAdapter implements EventDocumentPort {

    private final EventDocumentRepository eventDocumentRepository;

    @Override
    public Optional<EventDocument> findById(UUID documentId) {
        return eventDocumentRepository.findById(documentId);
    }

    @Override
    public List<EventDocument> findByEventId(UUID eventId) {
        return eventDocumentRepository.findByEventIdOrderByCreatedAtDesc(eventId);
    }

    @Override
    public EventDocument save(EventDocument document) {
        return eventDocumentRepository.save(document);
    }
}
