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
    boolean briefClarification,
    boolean briefVersionContradiction,
    String expectedAnswerType,
    String answerSchemaJson,
    String affectedObjectsJson,
    int readinessWeight,
    String resolutionStrategy,
    String resolutionMode,
    String resolutionItemType,
    String gapType,
    String fieldPath,
    String proposedValue,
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
        return from(issue, null);
    }

    /** Maps overdue state only when the owning event's local date is known. */
    public static PlanningIssueResponse from(PlanningIssue issue, LocalDate eventToday) {
        boolean isOpen = issue.getStatus() == PlanningIssue.PlanningIssueStatus.OPEN
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.ANSWERED
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.REOPENED
            || issue.getStatus() == PlanningIssue.PlanningIssueStatus.ESCALATED;
        boolean overdue = issue.getDueDate() != null
            && isOpen
            && eventToday != null
            && issue.getDueDate().isBefore(eventToday);
        ResolutionMode mode = issue.getResolutionMode();
        ResolutionItemType itemType = issue.getResolutionItemType();
        GapType gap = issue.getGapType();
        return new PlanningIssueResponse(
            issue.getId(), issue.getEventId(),
            issue.getQuestion(), issue.getReason(),
            issue.getSeverity().name(), issue.getStatus().name(),
            issue.getSource().name(),
            issue.isBriefClarification(),
            issue.isBriefVersionContradiction(),
            issue.getExpectedAnswerType(),
            issue.getAnswerSchemaJson(), issue.getAffectedObjectsJson(),
            issue.getReadinessWeight(), issue.getResolutionStrategy(),
            mode != null ? mode.name() : null,
            itemType != null ? itemType.name() : null,
            gap != null ? gap.name() : null,
            issue.getFieldPath(),
            proposedValueOf(issue),
            issue.getAnswerJson(), issue.getAppliedPatchesJson(),
            issue.getResolvedBy(), issue.getResolvedAt(),
            issue.getAssignedTo(), issue.getAssignedBy(), issue.getAssignedAt(),
            issue.getDueDate(), overdue,
            issue.getCreatedAt(), issue.getUpdatedAt()
        );
    }

    private static final java.util.regex.Pattern LEGACY_PROPOSED_VALUE =
        java.util.regex.Pattern.compile("says .+? is \\\"(.+?)\\\", but the event form");

    /**
     * Conflicts created before V93 only carry the brief's value inside the
     * question sentence; recover it so old decisions render the same way.
     */
    private static String proposedValueOf(PlanningIssue issue) {
        if (issue.getProposedValue() != null) return issue.getProposedValue();
        if (issue.getQuestion() == null) return null;
        java.util.regex.Matcher matcher = LEGACY_PROPOSED_VALUE.matcher(issue.getQuestion());
        return matcher.find() ? matcher.group(1) : null;
    }
}
