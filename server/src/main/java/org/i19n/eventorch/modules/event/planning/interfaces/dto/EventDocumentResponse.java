package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;

import java.time.Instant;
import java.util.UUID;

public record EventDocumentResponse(
    UUID id,
    String documentType,
    UUID serviceEngagementId,
    String filename,
    String contentType,
    long sizeBytes,
    Instant uploadedAt
) {
    public static EventDocumentResponse from(EventDocument document) {
        return new EventDocumentResponse(
            document.getId(),
            document.getDocumentType(),
            document.getServiceEngagementId(),
            document.getFilename(),
            document.getContentType(),
            document.getSizeBytes(),
            document.getCreatedAt()
        );
    }
}
