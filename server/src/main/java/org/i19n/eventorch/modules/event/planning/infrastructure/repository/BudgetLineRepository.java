package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BudgetLineRepository extends JpaRepository<BudgetLine, UUID> {

    List<BudgetLine> findByEventBudgetIdOrderBySortOrderAscCreatedAtAsc(UUID eventBudgetId);

    void deleteByEventBudgetId(UUID eventBudgetId);
}
