package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssueEscalation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PlanningIssueEscalationRepository extends JpaRepository<PlanningIssueEscalation, UUID> {
    Optional<PlanningIssueEscalation> findByToken(String token);
    Optional<PlanningIssueEscalation> findTopByIssueIdOrderByCreatedAtDesc(UUID issueId);
}
