package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PortfolioWorkService;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A clarification/conflict issue for the portfolio (Events list) widgets —
 * a read-only summary, not the full resolution schema ClarificationQuestionsPanel
 * uses per-event. Routing is to Open Questions, the canonical page every
 * such issue is resolvable on regardless of which event surface raised it.
 */
public record OrgPlanningIssueResponse(
    UUID id,
    UUID eventId,
    String eventName,
    String eventSlug,
    String eventStatus,
    String question,
    String reason,
    String severity,
    String status,
    UUID assignedTo,
    LocalDate dueDate,
    Instant createdAt
) {
    public static OrgPlanningIssueResponse from(PortfolioWorkService.MyIssue enriched) {
        var issue = enriched.issue();
        return new OrgPlanningIssueResponse(
            issue.getId(),
            issue.getEventId(),
            enriched.eventName(),
            enriched.eventSlug(),
            enriched.eventStatus() != null ? enriched.eventStatus().name() : null,
            issue.getQuestion(),
            issue.getReason(),
            issue.getSeverity().name(),
            issue.getStatus().name(),
            issue.getAssignedTo(),
            issue.getDueDate(),
            issue.getCreatedAt()
        );
    }
}
