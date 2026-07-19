package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetVersion;

import java.util.List;

public interface BudgetVersionPort {
    BudgetVersion save(BudgetVersion version);
    List<BudgetVersion> findByEventBudgetId(java.util.UUID eventBudgetId);
}
