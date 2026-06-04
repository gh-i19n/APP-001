package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PlanningIssueResponse(
    UUID id,
    UUID eventId,
    String question,
    String reason,
    String severity,
    String status,
    String source,
    String ownerRole,
    boolean clientVisible,
    String relatedEntityType,
    String relatedEntityId,
    String nextAction,
    String resolutionOutcome,
    String clientDecisionJson,
    Instant clientDecidedAt,
    Instant plannerReviewedAt,
    String expectedAnswerType,
    String answerSchemaJson,
    String affectedObjectsJson,
    int readinessWeight,
    String resolutionStrategy,
    String answerJson,
    String appliedPatchesJson,
    String resolvedBy,
    Instant resolvedAt,
    Instant createdAt,
    Instant updatedAt
) {
    public static PlanningIssueResponse from(PlanningIssue issue) {
        return new PlanningIssueResponse(
            issue.getId(), issue.getEventId(),
            issue.getQuestion(), issue.getReason(),
            issue.getSeverity().name(), issue.getStatus().name(),
            issue.getSource().name(), issue.getOwnerRole().name(),
            issue.isClientVisible(), issue.getRelatedEntityType(),
            issue.getRelatedEntityId(), issue.getNextAction(),
            issue.getResolutionOutcome(), issue.getClientDecisionJson(),
            issue.getClientDecidedAt(), issue.getPlannerReviewedAt(),
            issue.getExpectedAnswerType(),
            issue.getAnswerSchemaJson(), issue.getAffectedObjectsJson(),
            issue.getReadinessWeight(), issue.getResolutionStrategy(),
            issue.getAnswerJson(), issue.getAppliedPatchesJson(),
            issue.getResolvedBy(), issue.getResolvedAt(),
            issue.getCreatedAt(), issue.getUpdatedAt()
        );
    }
}
