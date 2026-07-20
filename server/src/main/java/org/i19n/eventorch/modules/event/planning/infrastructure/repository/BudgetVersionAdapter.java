package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetVersionPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetVersion;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class BudgetVersionAdapter implements BudgetVersionPort {

    private final BudgetVersionRepository repository;

    @Override
    public BudgetVersion save(BudgetVersion version) {
        return repository.save(version);
    }

    @Override
    public List<BudgetVersion> findByEventBudgetId(UUID eventBudgetId) {
        return repository.findByEventBudgetIdOrderByVersionNumberDesc(eventBudgetId);
    }
}
