package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BudgetVersionRepository extends JpaRepository<BudgetVersion, UUID> {
    List<BudgetVersion> findByEventBudgetIdOrderByVersionNumberDesc(UUID eventBudgetId);
}
