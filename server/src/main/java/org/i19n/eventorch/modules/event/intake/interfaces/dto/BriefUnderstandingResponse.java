package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;

import java.time.Instant;
import java.util.UUID;

public record BriefUnderstandingResponse(
    UUID id,
    UUID planId,
    UUID eventId,
    UUID sourceDocumentId,
    BriefUnderstandingStatus status,
    int latestVersionNumber,
    UUID latestConfirmedVersionId,
    Instant confirmedAt,
    CorporateEventNormalization content
) {
    public static BriefUnderstandingResponse from(
        BriefUnderstanding understanding,
        CorporateEventNormalization content
    ) {
        return new BriefUnderstandingResponse(
            understanding.getId(),
            understanding.getPlanId(),
            understanding.getEventId(),
            understanding.getCurrentDocumentId(),
            understanding.getStatus(),
            understanding.getLatestVersionNumber(),
            understanding.getLatestConfirmedVersionId(),
            understanding.getConfirmedAt(),
            content
        );
    }
}
