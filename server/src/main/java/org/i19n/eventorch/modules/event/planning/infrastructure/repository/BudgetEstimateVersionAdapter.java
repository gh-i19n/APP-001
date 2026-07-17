package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetEstimateVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class BudgetEstimateVersionAdapter implements BudgetEstimateVersionPort {

    private final BudgetEstimateVersionRepository repository;

    @Override
    public BudgetEstimateVersion save(BudgetEstimateVersion version) {
        return repository.save(version);
    }

    @Override
    public Optional<BudgetEstimateVersion> findById(UUID id) {
        return repository.findById(id);
    }
}
