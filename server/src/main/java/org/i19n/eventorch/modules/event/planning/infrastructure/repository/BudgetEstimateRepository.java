package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BudgetEstimateRepository extends JpaRepository<BudgetEstimate, UUID> {
    Optional<BudgetEstimate> findByPlanId(UUID planId);
}
