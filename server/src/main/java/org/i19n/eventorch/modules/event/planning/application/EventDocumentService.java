package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventDocumentPort;
import org.i19n.eventorch.modules.event.planning.application.port.FileStoragePort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventDocumentService {

    private final EventDocumentPort documentPort;
    private final FileStoragePort fileStoragePort;
    private final EventCollaborationPort eventPort;
    private final TenantContext tenantContext;

    public record StoredContent(EventDocument document, byte[] content) {}

    @Transactional
    public EventDocument storeDocument(
        UUID eventId,
        String documentType,
        String filename,
        String contentType,
        byte[] content,
        UUID uploadedBy,
        String extractedText
    ) {
        return storeDocument(eventId, null, documentType, filename, contentType,
            content, uploadedBy, extractedText);
    }

    @Transactional
    public EventDocument storeDocument(
        UUID eventId,
        UUID serviceEngagementId,
        String documentType,
        String filename,
        String contentType,
        byte[] content,
        UUID uploadedBy,
        String extractedText
    ) {
        Event event = requireEvent(eventId);
        String storageKey = fileStoragePort.store(eventId, filename, contentType, content);
        // Register cleanup before persistence: save/flush can fail after storage succeeds.
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
            new org.springframework.transaction.support.TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if(status != STATUS_COMMITTED) fileStoragePort.delete(storageKey);
                }
            });
        EventDocument document = new EventDocument();
        document.setOrganizationId(event.getOrganizationId());
        document.setEventId(eventId);
        document.setServiceEngagementId(serviceEngagementId);
        document.setDocumentType(documentType);
        document.setFilename(filename);
        document.setContentType(contentType);
        document.setSizeBytes(content.length);
        document.setStorageKey(storageKey);
        document.setUploadedBy(uploadedBy);
        document.setExtractedText(extractedText);
        return documentPort.save(document);
    }

    @Transactional(readOnly = true)
    public List<EventDocument> listByEvent(String eventIdOrSlug) {
        return listByEvent(requireEvent(eventIdOrSlug).getId());
    }

    @Transactional(readOnly = true)
    public List<EventDocument> listByEvent(UUID eventId) {
        requireEvent(eventId);
        return documentPort.findByEventId(eventId);
    }

    @Transactional(readOnly = true)
    public StoredContent getContent(UUID documentId) {
        EventDocument document = requireDocument(documentId);
        byte[] content = fileStoragePort.retrieve(document.getStorageKey());
        return new StoredContent(document, content);
    }

    @Transactional(readOnly = true)
    public StoredContent getContent(String eventIdOrSlug, UUID documentId) {
        Event event = requireEvent(eventIdOrSlug);
        EventDocument document = requireDocument(documentId);
        if (!event.getId().equals(document.getEventId())) {
            throw new IllegalArgumentException("Document not found: " + documentId);
        }
        return new StoredContent(document, fileStoragePort.retrieve(document.getStorageKey()));
    }

    @Transactional(readOnly = true)
    public EventDocument getById(UUID documentId) {
        return requireDocument(documentId);
    }

    @Transactional(readOnly = true)
    public EventDocument getById(String eventIdOrSlug, UUID documentId) {
        Event event = requireEvent(eventIdOrSlug);
        EventDocument document = requireDocument(documentId);
        if (!event.getId().equals(document.getEventId())) {
            throw new IllegalArgumentException("Document not found: " + documentId);
        }
        return document;
    }

    private EventDocument requireDocument(UUID documentId) {
        return documentPort.findById(documentId)
            .filter(d -> tenantContext.getOrganizationId().equals(d.getOrganizationId()))
            .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));
    }

    private Event requireEvent(UUID eventId) {
        return eventPort.findEventById(eventId)
            .filter(event -> tenantContext.getOrganizationId().equals(event.getOrganizationId()))
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }
}
