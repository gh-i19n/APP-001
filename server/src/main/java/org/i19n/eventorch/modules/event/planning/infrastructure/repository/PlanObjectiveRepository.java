package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlanObjectiveRepository extends JpaRepository<PlanObjective, UUID> {

    List<PlanObjective> findByPlanIdOrderByPriorityAscSortOrderAsc(UUID planId);

    void deleteByPlanId(UUID planId);
}
