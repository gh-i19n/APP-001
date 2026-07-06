package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.GapType;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionMode;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record PlanningIssueResponse(
    UUID id,
    UUID eventId,
    String question,
    String reason,
    String severity,
    String status,
    String source,
    String expectedAnswerType,
    String answerSchemaJson,
    String affectedObjectsJson,
    int readinessWeight,
    String resolutionStrategy,
    String resolutionMode,
    String resolutionItemType,
    String gapType,
    String fieldPath,
    String answerJson,
    String appliedPatchesJson,
    String resolvedBy,
    Instant resolvedAt,
    UUID assignedTo,
    UUID assignedBy,
    Instant assignedAt,
    LocalDate dueDate,
    boolean overdue,
    Instant createdAt,
    Instant updatedAt
) {
    public static PlanningIssueResponse from(PlanningIssue issue) {
        boolean isOpen = issue.getStatus() == PlanningIssue.PlanningIssueStatus.OPEN
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.REOPENED
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.ESCALATED;
        boolean overdue = issue.getDueDate() != null
            && isOpen
            && issue.getDueDate().isBefore(LocalDate.now());
        ResolutionMode mode = issue.getResolutionMode();
        ResolutionItemType itemType = issue.getResolutionItemType();
        GapType gap = issue.getGapType();
        return new PlanningIssueResponse(
            issue.getId(), issue.getEventId(),
            issue.getQuestion(), issue.getReason(),
            issue.getSeverity().name(), issue.getStatus().name(),
            issue.getSource().name(),
            issue.getExpectedAnswerType(),
            issue.getAnswerSchemaJson(), issue.getAffectedObjectsJson(),
            issue.getReadinessWeight(), issue.getResolutionStrategy(),
            mode != null ? mode.name() : null,
            itemType != null ? itemType.name() : null,
            gap != null ? gap.name() : null,
            issue.getFieldPath(),
            issue.getAnswerJson(), issue.getAppliedPatchesJson(),
            issue.getResolvedBy(), issue.getResolvedAt(),
            issue.getAssignedTo(), issue.getAssignedBy(), issue.getAssignedAt(),
            issue.getDueDate(), overdue,
            issue.getCreatedAt(), issue.getUpdatedAt()
        );
    }
}
