package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventDocumentPort;
import org.i19n.eventorch.modules.event.planning.application.port.FileStoragePort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventDocumentServiceTest {

    @Mock private EventDocumentPort documentPort;
    @Mock private FileStoragePort fileStoragePort;
    @Mock private EventCollaborationPort eventPort;
    @Mock private TenantContext tenantContext;

    private EventDocumentService newService() {
        return new EventDocumentService(documentPort, fileStoragePort, eventPort, tenantContext);
    }

    @Test
    void storeDocumentPersistsTheFileAndTheMetadataRow() {
        EventDocumentService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(fileStoragePort.store(eq(eventId), eq("brief.pdf"), eq("application/pdf"), any()))
            .thenReturn(eventId + "/stored-key.pdf");
        when(documentPort.save(any(EventDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        byte[] content = "content".getBytes();
        // storeDocument runs inside @Transactional and registers a rollback hook
        // that deletes the stored file. Without Spring here, open the
        // synchronization scope that transaction would provide.
        EventDocument saved;
        TransactionSynchronizationManager.initSynchronization();
        try {
            saved = service.storeDocument(
                eventId, "BRIEF_SOURCE", "brief.pdf", "application/pdf", content, userId,
                "Extracted brief text");
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }

        assertThat(saved.getOrganizationId()).isEqualTo(orgId);
        assertThat(saved.getEventId()).isEqualTo(eventId);
        assertThat(saved.getDocumentType()).isEqualTo("BRIEF_SOURCE");
        assertThat(saved.getFilename()).isEqualTo("brief.pdf");
        assertThat(saved.getContentType()).isEqualTo("application/pdf");
        assertThat(saved.getSizeBytes()).isEqualTo(content.length);
        assertThat(saved.getStorageKey()).isEqualTo(eventId + "/stored-key.pdf");
        assertThat(saved.getUploadedBy()).isEqualTo(userId);
        assertThat(saved.getExtractedText()).isEqualTo("Extracted brief text");
    }

    @Test
    void listByEventReturnsDocumentsOrderedByTheAdapter() {
        EventDocumentService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        EventDocument doc = new EventDocument();
        doc.setId(UUID.randomUUID());

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(documentPort.findByEventId(eventId)).thenReturn(List.of(doc));

        List<EventDocument> result = service.listByEvent(eventId);

        assertThat(result).containsExactly(doc);
    }

    @Test
    void getContentRetrievesBytesForADocumentBelongingToTheCurrentOrganization() {
        EventDocumentService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();

        EventDocument doc = new EventDocument();
        doc.setId(documentId);
        doc.setOrganizationId(orgId);
        doc.setStorageKey("some/key.pdf");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(documentPort.findById(documentId)).thenReturn(Optional.of(doc));
        when(fileStoragePort.retrieve("some/key.pdf")).thenReturn("bytes".getBytes());

        EventDocumentService.StoredContent result = service.getContent(documentId);

        assertThat(result.document()).isEqualTo(doc);
        assertThat(result.content()).isEqualTo("bytes".getBytes());
    }

    @Test
    void getContentRejectsADocumentBelongingToAnotherOrganization() {
        EventDocumentService service = newService();
        UUID documentId = UUID.randomUUID();

        EventDocument doc = new EventDocument();
        doc.setId(documentId);
        doc.setOrganizationId(UUID.randomUUID());

        when(tenantContext.getOrganizationId()).thenReturn(UUID.randomUUID());
        when(documentPort.findById(documentId)).thenReturn(Optional.of(doc));

        assertThatThrownBy(() -> service.getContent(documentId))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
