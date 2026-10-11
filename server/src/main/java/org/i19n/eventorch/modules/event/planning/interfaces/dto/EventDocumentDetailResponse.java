package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventDocument;

import java.time.Instant;
import java.util.UUID;

public record EventDocumentDetailResponse(
    UUID id,
    String documentType,
    UUID serviceEngagementId,
    String filename,
    String contentType,
    long sizeBytes,
    Instant uploadedAt,
    String extractedText
) {
    public static EventDocumentDetailResponse from(EventDocument document) {
        return new EventDocumentDetailResponse(
            document.getId(),
            document.getDocumentType(),
            document.getServiceEngagementId(),
            document.getFilename(),
            document.getContentType(),
            document.getSizeBytes(),
            document.getCreatedAt(),
            document.getExtractedText()
        );
    }
}
