package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlannerAssumptionRepository extends JpaRepository<PlannerAssumption, UUID> {

    List<PlannerAssumption> findByPlanIdOrderByCreatedAtAsc(UUID planId);

    void deleteByPlanId(UUID planId);
}
