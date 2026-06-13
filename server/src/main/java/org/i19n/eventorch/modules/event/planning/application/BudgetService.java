package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BudgetLineRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventBudgetRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BudgetService {

    private final EventBudgetRepository eventBudgetRepository;
    private final BudgetLineRepository budgetLineRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;

    public record BudgetWithLines(EventBudget budget, List<BudgetLine> lines) {}

    public record UpsertBudgetCommand(
        BigDecimal totalAmount,
        String currency,
        BudgetStatus status,
        String notes
    ) {}

    public record AddLineCommand(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        int sortOrder,
        String notes
    ) {}

    public record UpdateLineCommand(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        int sortOrder,
        String notes
    ) {}

    @Transactional(readOnly = true)
    public BudgetWithLines getBudget(UUID eventId) {
        EventBudget budget = eventBudgetRepository.findByEventId(eventId)
            .orElseGet(() -> newDraftBudget(eventId));
        List<BudgetLine> lines = budget.getId() == null
            ? List.of()
            : budgetLineRepository.findByEventBudgetIdOrderBySortOrderAscCreatedAtAsc(budget.getId());
        return new BudgetWithLines(budget, lines);
    }

    @Transactional
    public EventBudget upsertBudget(UUID eventId, UpsertBudgetCommand cmd) {
        EventBudget budget = eventBudgetRepository.findByEventId(eventId)
            .orElseGet(() -> newDraftBudget(eventId));
        if (cmd.totalAmount() != null) budget.setTotalAmount(cmd.totalAmount());
        if (cmd.currency() != null && !cmd.currency().isBlank()) budget.setCurrency(cmd.currency());
        if (cmd.status() != null) budget.setStatus(cmd.status());
        budget.setNotes(cmd.notes());
        return eventBudgetRepository.save(budget);
    }

    @Transactional
    public BudgetLine addLine(UUID eventId, AddLineCommand cmd) {
        EventBudget budget = getOrCreateBudget(eventId);
        BudgetLine line = new BudgetLine();
        line.setEventBudgetId(budget.getId());
        line.setLabel(cmd.label());
        line.setCategory(cmd.category());
        line.setCapabilityType(cmd.capabilityType());
        line.setWorkstreamId(cmd.workstreamId());
        line.setAllocatedAmount(cmd.allocatedAmount() != null ? cmd.allocatedAmount() : BigDecimal.ZERO);
        line.setSortOrder(cmd.sortOrder());
        line.setNotes(cmd.notes());
        return budgetLineRepository.save(line);
    }

    @Transactional
    public BudgetLine updateLine(UUID eventId, UUID lineId, UpdateLineCommand cmd) {
        EventBudget budget = eventBudgetRepository.findByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("No budget found for event " + eventId));
        BudgetLine line = budgetLineRepository.findById(lineId)
            .filter(l -> l.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + lineId));
        if (cmd.label() != null && !cmd.label().isBlank()) line.setLabel(cmd.label());
        if (cmd.category() != null) line.setCategory(cmd.category());
        if (cmd.capabilityType() != null) line.setCapabilityType(cmd.capabilityType());
        if (cmd.workstreamId() != null) line.setWorkstreamId(cmd.workstreamId());
        if (cmd.allocatedAmount() != null) line.setAllocatedAmount(cmd.allocatedAmount());
        line.setSortOrder(cmd.sortOrder());
        if (cmd.notes() != null) line.setNotes(cmd.notes());
        return budgetLineRepository.save(line);
    }

    @Transactional
    public void removeLine(UUID eventId, UUID lineId) {
        EventBudget budget = eventBudgetRepository.findByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("No budget found for event " + eventId));
        BudgetLine line = budgetLineRepository.findById(lineId)
            .filter(l -> l.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + lineId));
        serviceRequirementRepository.clearBudgetLineId(line.getId());
        budgetLineRepository.delete(line);
    }

    @Transactional
    public void linkService(UUID serviceId, UUID budgetLineId) {
        ServiceRequirement service = serviceRequirementRepository.findById(serviceId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceId));
        budgetLineRepository.findById(budgetLineId)
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + budgetLineId));
        service.setBudgetLineId(budgetLineId);
        serviceRequirementRepository.save(service);
    }

    @Transactional
    public void unlinkService(UUID serviceId) {
        ServiceRequirement service = serviceRequirementRepository.findById(serviceId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceId));
        service.setBudgetLineId(null);
        serviceRequirementRepository.save(service);
    }

    private EventBudget getOrCreateBudget(UUID eventId) {
        return eventBudgetRepository.findByEventId(eventId)
            .orElseGet(() -> eventBudgetRepository.save(newDraftBudget(eventId)));
    }

    private EventBudget newDraftBudget(UUID eventId) {
        EventBudget b = new EventBudget();
        b.setEventId(eventId);
        return b;
    }
}
