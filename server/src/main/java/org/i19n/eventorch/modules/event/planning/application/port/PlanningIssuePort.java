package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlanningIssuePort {
    Optional<PlanningIssue> findIssueById(UUID id);

    PlanningIssue saveIssue(PlanningIssue issue);

    List<PlanningIssue> findByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<PlanningIssue> findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(
        UUID eventId,
        PlanningIssue.PlanningIssueStatus status
    );

    long countByEventIdAndStatus(UUID eventId, PlanningIssue.PlanningIssueStatus status);

    List<PlanningIssue> findByEventIdAndSource(
        UUID eventId,
        PlanningIssue.PlanningIssueSource source
    );

    List<PlanningIssue> findByEventIdAndSourceAndStatus(
        UUID eventId,
        PlanningIssue.PlanningIssueSource source,
        PlanningIssue.PlanningIssueStatus status
    );

    List<PlanningIssue> findByEventIdAndSourceAndStatusAndFieldPathIn(
        UUID eventId,
        PlanningIssue.PlanningIssueSource source,
        PlanningIssue.PlanningIssueStatus status,
        Collection<String> fieldPaths
    );

    /**
     * Open (or reopened/escalated) AI-inferred issues of a given kind on a
     * single field — used to auto-resolve a stale brief-drift conflict when a
     * planner's direct UOB edit authoritatively settles the same field.
     */
    List<PlanningIssue> findByEventIdAndSourceAndResolutionItemTypeAndFieldPathAndStatusIn(
        UUID eventId,
        PlanningIssue.PlanningIssueSource source,
        ResolutionItemType resolutionItemType,
        String fieldPath,
        Collection<PlanningIssue.PlanningIssueStatus> statuses
    );

    List<PlanningIssue> findByAssignedToIsNotNullAndStatusAndDueDateBetween(
        PlanningIssue.PlanningIssueStatus status,
        LocalDate from,
        LocalDate to
    );

    List<PlanningIssue> findByAssignedToIsNotNullAndStatusAndDueDateBefore(
        PlanningIssue.PlanningIssueStatus status,
        LocalDate date
    );

    /**
     * Every unresolved clarification/conflict issue across the organization
     * — PlanningIssue has no organizationId column, only eventId, so this
     * joins through Event to scope it. Backs the portfolio-level "needs
     * attention" (unassigned) and "open items" (assigned to me) views.
     */
    List<PlanningIssue> findOpenIssuesForOrganization(
        UUID organizationId,
        Collection<PlanningIssue.PlanningIssueStatus> statuses
    );
}
