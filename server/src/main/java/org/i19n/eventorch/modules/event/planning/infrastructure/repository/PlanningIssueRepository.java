package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface PlanningIssueRepository
    extends JpaRepository<PlanningIssue, UUID>, PlanningIssuePort {

    @Override
    default java.util.Optional<PlanningIssue> findIssueById(UUID id) {
        return findById(id);
    }

    @Override
    default PlanningIssue saveIssue(PlanningIssue issue) {
        return save(issue);
    }

    List<PlanningIssue> findByEventIdOrderByCreatedAtDesc(UUID eventId);
    List<PlanningIssue> findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(UUID eventId, PlanningIssue.PlanningIssueStatus status);
    long countByEventIdAndStatus(UUID eventId, PlanningIssue.PlanningIssueStatus status);
    List<PlanningIssue> findByEventIdAndSource(UUID eventId, PlanningIssue.PlanningIssueSource source);

    List<PlanningIssue> findByEventIdAndSourceAndStatus(
        UUID eventId, PlanningIssue.PlanningIssueSource source, PlanningIssue.PlanningIssueStatus status);

    List<PlanningIssue> findByEventIdAndSourceAndStatusAndFieldPathIn(
        UUID eventId, PlanningIssue.PlanningIssueSource source,
        PlanningIssue.PlanningIssueStatus status, Collection<String> fieldPaths);

    List<PlanningIssue> findByEventIdAndSourceAndStatusAndResolutionItemType(
        UUID eventId, PlanningIssue.PlanningIssueSource source,
        PlanningIssue.PlanningIssueStatus status, ResolutionItemType resolutionItemType);

    @Override
    List<PlanningIssue> findByEventIdAndSourceAndResolutionItemTypeAndFieldPathAndStatusIn(
        UUID eventId, PlanningIssue.PlanningIssueSource source,
        ResolutionItemType resolutionItemType, String fieldPath,
        Collection<PlanningIssue.PlanningIssueStatus> statuses);

    List<PlanningIssue> findByAssignedToIsNotNullAndStatusAndDueDateBetween(
        PlanningIssue.PlanningIssueStatus status, LocalDate from, LocalDate to);

    List<PlanningIssue> findByAssignedToIsNotNullAndStatusAndDueDateBefore(
        PlanningIssue.PlanningIssueStatus status, LocalDate date);

    @Override
    @Query("""
        select i from PlanningIssue i
        where i.eventId in (select e.id from Event e where e.organizationId = :organizationId)
        and i.status in :statuses
        order by i.dueDate asc nulls last, i.createdAt desc""")
    List<PlanningIssue> findOpenIssuesForOrganization(
        @Param("organizationId") UUID organizationId,
        @Param("statuses") Collection<PlanningIssue.PlanningIssueStatus> statuses
    );
}
