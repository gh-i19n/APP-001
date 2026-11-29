package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssueEscalation;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PlanningIssueEscalationRepository extends JpaRepository<PlanningIssueEscalation, UUID> {
    Optional<PlanningIssueEscalation> findByToken(String token);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select escalation from PlanningIssueEscalation escalation where escalation.token = :token")
    Optional<PlanningIssueEscalation> findByTokenForUpdate(@Param("token") String token);
    Optional<PlanningIssueEscalation> findTopByIssueIdOrderByCreatedAtDesc(UUID issueId);
}
