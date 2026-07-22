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
    boolean current,
    String snapshotJson,
    Instant decidedAt,
    Instant createdAt
) {
    public static ConceptInternalReviewResponse from(ConceptInternalReview r, boolean current) {
        return new ConceptInternalReviewResponse(
            r.getId(), r.getEventId(), r.getRequestedBy(), r.getReviewerId(),
            r.getStatus(), r.getComment(), current, r.getSnapshotJson(),
            r.getDecidedAt(), r.getCreatedAt());
    }
}
