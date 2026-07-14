package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjectivesDraft;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PlanObjectivesDraftRepository extends JpaRepository<PlanObjectivesDraft, UUID> {

    Optional<PlanObjectivesDraft> findByPlanId(UUID planId);
}
