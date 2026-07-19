package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.ConceptReviewStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;

import java.time.Instant;
import java.util.UUID;

public record ConceptInternalReviewResponse(
    UUID id,
    UUID eventId,
    UUID requestedBy,
    UUID reviewerId,
    ConceptReviewStatus status,
    String comment,
    Instant decidedAt,
    Instant createdAt
) {
    public static ConceptInternalReviewResponse from(ConceptInternalReview r) {
        return new ConceptInternalReviewResponse(
            r.getId(), r.getEventId(), r.getRequestedBy(), r.getReviewerId(),
            r.getStatus(), r.getComment(), r.getDecidedAt(), r.getCreatedAt());
    }
}
