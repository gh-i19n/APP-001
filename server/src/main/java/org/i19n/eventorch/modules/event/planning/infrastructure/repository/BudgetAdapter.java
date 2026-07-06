package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class BudgetAdapter implements BudgetPort {

    private final EventBudgetRepository eventBudgetRepository;
    private final BudgetLineRepository budgetLineRepository;

    @Override
    public Optional<EventBudget> findBudgetByEventId(UUID eventId) {
        return eventBudgetRepository.findByEventId(eventId);
    }

    @Override
    public EventBudget saveBudget(EventBudget budget) {
        return eventBudgetRepository.save(budget);
    }

    @Override
    public Optional<BudgetLine> findBudgetLineById(UUID lineId) {
        return budgetLineRepository.findById(lineId);
    }

    @Override
    public List<BudgetLine> findBudgetLines(UUID eventBudgetId) {
        return budgetLineRepository
            .findByEventBudgetIdOrderBySortOrderAscCreatedAtAsc(eventBudgetId);
    }

    @Override
    public BudgetLine saveBudgetLine(BudgetLine line) {
        return budgetLineRepository.save(line);
    }

    @Override
    public void deleteBudgetLine(BudgetLine line) {
        budgetLineRepository.delete(line);
    }
}
