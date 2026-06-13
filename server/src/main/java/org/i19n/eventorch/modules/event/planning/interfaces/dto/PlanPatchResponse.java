package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;

import java.time.Instant;
import java.util.UUID;

public record PlanPatchResponse(
    UUID id,
    UUID eventId,
    UUID issueId,
    String operation,
    String targetType,
    String targetId,
    String patchJson,
    String status,
    String failureReason,
    Instant createdAt,
    Instant updatedAt,
    Instant appliedAt
) {
    public static PlanPatchResponse from(PlanPatch patch) {
        return new PlanPatchResponse(
            patch.getId(),
            patch.getEventId(),
            patch.getIssueId(),
            patch.getOperation().name(),
            patch.getTargetType(),
            patch.getTargetId(),
            patch.getPatchJson(),
            patch.getStatus().name(),
            patch.getFailureReason(),
            patch.getCreatedAt(),
            patch.getUpdatedAt(),
            patch.getAppliedAt()
        );
    }
}
