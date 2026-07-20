package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;

import java.time.Instant;
import java.util.UUID;

/**
 * A versioned brief source. Exposes a preview rather than the full raw text —
 * the list is for provenance ("what was uploaded, when"), not re-reading the
 * whole brief.
 */
public record BriefDocumentResponse(
    UUID id,
    int versionNumber,
    String source,
    int textLength,
    String preview,
    Instant createdAt,
    UUID documentId
) {
    private static final int PREVIEW_LENGTH = 160;

    public static BriefDocumentResponse from(BriefDocument document) {
        String raw = document.getRawText() != null ? document.getRawText().strip() : "";
        String preview = raw.length() > PREVIEW_LENGTH
            ? raw.substring(0, PREVIEW_LENGTH) + "…"
            : raw;
        return new BriefDocumentResponse(
            document.getId(),
            document.getVersionNumber(),
            document.getSource(),
            raw.length(),
            preview,
            document.getCreatedAt(),
            document.getDocumentId()
        );
    }
}
