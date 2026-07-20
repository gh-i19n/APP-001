package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimatePort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimate;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class BudgetEstimateAdapter implements BudgetEstimatePort {

    private final BudgetEstimateRepository repository;

    @Override
    public BudgetEstimate save(BudgetEstimate estimate) {
        return repository.save(estimate);
    }

    @Override
    public Optional<BudgetEstimate> findByPlanId(UUID planId) {
        return repository.findByPlanId(planId);
    }
}
