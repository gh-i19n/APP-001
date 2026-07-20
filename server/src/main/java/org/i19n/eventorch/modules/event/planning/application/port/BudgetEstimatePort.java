package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;

import java.util.Optional;
import java.util.UUID;

public interface BudgetEstimatePort {
    BudgetEstimate save(BudgetEstimate estimate);
    Optional<BudgetEstimate> findByPlanId(UUID planId);
}
