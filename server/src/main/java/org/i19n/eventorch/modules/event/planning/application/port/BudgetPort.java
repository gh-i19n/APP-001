package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BudgetPort {
    Optional<EventBudget> findBudgetByEventId(UUID eventId);

    EventBudget saveBudget(EventBudget budget);

    Optional<BudgetLine> findBudgetLineById(UUID lineId);

    List<BudgetLine> findBudgetLines(UUID eventBudgetId);

    BudgetLine saveBudgetLine(BudgetLine line);

    void deleteBudgetLine(BudgetLine line);
}
