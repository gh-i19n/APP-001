package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlanningIssueRepository extends JpaRepository<PlanningIssue, UUID> {
    List<PlanningIssue> findByEventIdOrderByCreatedAtDesc(UUID eventId);
    List<PlanningIssue> findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(UUID eventId, PlanningIssue.PlanningIssueStatus status);
    long countByEventIdAndStatus(UUID eventId, PlanningIssue.PlanningIssueStatus status);
}
