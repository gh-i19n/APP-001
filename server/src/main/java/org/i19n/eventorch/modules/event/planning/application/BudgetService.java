package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.ApplyBriefUnderstandingEditService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BudgetService {

    private final BudgetPort budgetPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;
    private final ApplyBriefUnderstandingEditService briefUnderstandingEditService;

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
    public BudgetWithLines getBudget(String eventIdOrSlug) {
        return getBudget(requireEvent(eventIdOrSlug).getId());
    }

    @Transactional(readOnly = true)
    public BudgetWithLines getBudget(UUID eventId) {
        Event event = requireEvent(eventId);
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseGet(() -> newDraftBudget(event));
        List<BudgetLine> lines = budget.getId() == null
            ? List.of()
            : budgetPort.findBudgetLines(budget.getId());
        return new BudgetWithLines(budget, lines);
    }

    @Transactional
    public BudgetWithLines upsertBudget(String eventIdOrSlug, UpsertBudgetCommand cmd) {
        UUID eventId = requireEvent(eventIdOrSlug).getId();
        upsertBudget(eventId, cmd);
        return getBudget(eventId);
    }

    @Transactional
    public EventBudget upsertBudget(UUID eventId, UpsertBudgetCommand cmd) {
        Event event = requireEvent(eventId);
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseGet(() -> newDraftBudget(event));
        if (cmd.totalAmount() != null) budget.setTotalAmount(cmd.totalAmount());
        if (cmd.currency() != null && !cmd.currency().isBlank()) budget.setCurrency(cmd.currency());
        if (cmd.status() != null) budget.setStatus(cmd.status());
        budget.setNotes(cmd.notes());
        EventBudget saved = budgetPort.saveBudget(budget);
        Set<String> mirrored = mirrorToEvent(event, saved);
        collaborationService.trackActivity(
            event.getOrganizationId(), eventId, "BUDGET_UPDATED",
            EventCollaborationService.EVENT_BUDGET, saved.getId(),
            tenantContext.getUserId(), "Event budget updated", null);
        if (!mirrored.isEmpty()) {
            // Raise the same UOB contradiction the Event-details form path
            // raises when a new figure diverges from what the brief stated.
            briefUnderstandingEditService.reconcileAfterEventDetailsUpdate(eventId, mirrored);
        }
        return saved;
    }

    /**
     * Keep the canonical {@link EventBudget} headline in lock-step with the
     * Event's legacy planning fields when the budget is edited through the
     * Event details form. Only the total and currency are mirrored — lines,
     * status, and notes are owned exclusively by the Budget page.
     */
    @Transactional
    public void syncFromEventPlanningFields(UUID eventId) {
        Event event = requireEvent(eventId);
        boolean hasHeadline = event.getPlanningBudget() != null
            || (event.getPlanningCurrency() != null && !event.getPlanningCurrency().isBlank());
        if (!hasHeadline) {
            return;
        }
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseGet(() -> newDraftBudget(event));
        boolean changed = budget.getId() == null;
        if (event.getPlanningBudget() != null
            && (budget.getTotalAmount() == null
                || budget.getTotalAmount().compareTo(event.getPlanningBudget()) != 0)) {
            budget.setTotalAmount(event.getPlanningBudget());
            changed = true;
        }
        if (event.getPlanningCurrency() != null && !event.getPlanningCurrency().isBlank()
            && !event.getPlanningCurrency().equals(budget.getCurrency())) {
            budget.setCurrency(event.getPlanningCurrency());
            changed = true;
        }
        if (changed) {
            EventBudget saved = budgetPort.saveBudget(budget);
            // Emit the same activity signal the Budget page emits, so every
            // open surface for this event refreshes the budget live over SSE.
            collaborationService.trackActivity(
                event.getOrganizationId(), eventId, "BUDGET_UPDATED",
                EventCollaborationService.EVENT_BUDGET, saved.getId(),
                tenantContext.getUserId(), "Event budget updated", null);
        }
    }

    /**
     * Mirror the canonical budget headline back onto the Event's legacy
     * planning fields so every reader of those fields (Overview hero, Event
     * details form, event DTOs, impact analysis) reflects the single source
     * of truth without a separate edit. Returns the Event field names that
     * actually changed, so the caller can trigger the same UOB-reconciliation
     * pass the Event-details form triggers when it edits these fields.
     */
    private Set<String> mirrorToEvent(Event event, EventBudget budget) {
        Set<String> changedFields = new HashSet<>();
        if (budget.getTotalAmount() != null
            && (event.getPlanningBudget() == null
                || event.getPlanningBudget().compareTo(budget.getTotalAmount()) != 0)) {
            event.setPlanningBudget(budget.getTotalAmount());
            changedFields.add("planningBudget");
        }
        if (budget.getCurrency() != null && !budget.getCurrency().isBlank()
            && !budget.getCurrency().equals(event.getPlanningCurrency())) {
            event.setPlanningCurrency(budget.getCurrency());
            changedFields.add("planningCurrency");
        }
        if (!changedFields.isEmpty()) {
            eventPort.saveEvent(event);
        }
        return changedFields;
    }

    @Transactional
    public BudgetLine addLine(String eventIdOrSlug, AddLineCommand cmd) {
        return addLine(requireEvent(eventIdOrSlug).getId(), cmd);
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
        BudgetLine saved = budgetPort.saveBudgetLine(line);
        Event event = requireEvent(eventId);
        collaborationService.trackActivity(
            event.getOrganizationId(), eventId, "BUDGET_LINE_ADDED",
            EventCollaborationService.BUDGET_LINE, saved.getId(),
            tenantContext.getUserId(), "Budget allocation added: " + saved.getLabel(), null);
        return saved;
    }

    @Transactional
    public BudgetLine updateLine(String eventIdOrSlug, UUID lineId, UpdateLineCommand cmd) {
        return updateLine(requireEvent(eventIdOrSlug).getId(), lineId, cmd);
    }

    @Transactional
    public BudgetLine updateLine(UUID eventId, UUID lineId, UpdateLineCommand cmd) {
        Event event = requireEvent(eventId);
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("No budget found for event " + eventId));
        BudgetLine line = budgetPort.findBudgetLineById(lineId)
            .filter(l -> l.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + lineId));
        if (cmd.label() != null && !cmd.label().isBlank()) line.setLabel(cmd.label());
        if (cmd.category() != null) line.setCategory(cmd.category());
        if (cmd.capabilityType() != null) line.setCapabilityType(cmd.capabilityType());
        if (cmd.workstreamId() != null) line.setWorkstreamId(cmd.workstreamId());
        if (cmd.allocatedAmount() != null) line.setAllocatedAmount(cmd.allocatedAmount());
        line.setSortOrder(cmd.sortOrder());
        if (cmd.notes() != null) line.setNotes(cmd.notes());
        BudgetLine saved = budgetPort.saveBudgetLine(line);
        collaborationService.trackActivity(
            event.getOrganizationId(), eventId, "BUDGET_LINE_UPDATED",
            EventCollaborationService.BUDGET_LINE, saved.getId(),
            tenantContext.getUserId(), "Budget allocation updated: " + saved.getLabel(), null);
        return saved;
    }

    @Transactional
    public void removeLine(String eventIdOrSlug, UUID lineId) {
        removeLine(requireEvent(eventIdOrSlug).getId(), lineId);
    }

    @Transactional
    public void removeLine(UUID eventId, UUID lineId) {
        Event event = requireEvent(eventId);
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("No budget found for event " + eventId));
        BudgetLine line = budgetPort.findBudgetLineById(lineId)
            .filter(l -> l.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + lineId));
        serviceRequirementPort.clearBudgetLineId(line.getId());
        budgetPort.deleteBudgetLine(line);
        collaborationService.trackActivity(
            event.getOrganizationId(), eventId, "BUDGET_LINE_REMOVED",
            EventCollaborationService.BUDGET_LINE, line.getId(),
            tenantContext.getUserId(), "Budget allocation removed: " + line.getLabel(), null);
    }

    @Transactional
    public void linkService(String eventIdOrSlug, UUID serviceId, UUID budgetLineId) {
        linkService(requireEvent(eventIdOrSlug).getId(), serviceId, budgetLineId);
    }

    @Transactional
    public void linkService(UUID eventId, UUID serviceId, UUID budgetLineId) {
        requireEvent(eventId);
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(serviceId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceId));
        BudgetLine line = budgetPort.findBudgetLineById(budgetLineId)
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + budgetLineId));
        EventBudget budget = budgetPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("No budget found for event " + eventId));
        if (!line.getEventBudgetId().equals(budget.getId())) {
            throw new IllegalArgumentException("Budget line does not belong to this event.");
        }
        service.setBudgetLineId(budgetLineId);
        serviceRequirementPort.saveServiceRequirement(service);
    }

    @Transactional
    public void unlinkService(String eventIdOrSlug, UUID serviceId) {
        unlinkService(requireEvent(eventIdOrSlug).getId(), serviceId);
    }

    @Transactional
    public void unlinkService(UUID eventId, UUID serviceId) {
        requireEvent(eventId);
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(serviceId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceId));
        service.setBudgetLineId(null);
        serviceRequirementPort.saveServiceRequirement(service);
    }

    private EventBudget getOrCreateBudget(UUID eventId) {
        Event event = requireEvent(eventId);
        return budgetPort.findBudgetByEventId(eventId)
            .orElseGet(() -> budgetPort.saveBudget(newDraftBudget(event)));
    }

    private EventBudget newDraftBudget(Event event) {
        EventBudget b = new EventBudget();
        b.setEventId(event.getId());
        if (event.getPlanningBudget() != null) {
            b.setTotalAmount(event.getPlanningBudget());
        }
        if (event.getPlanningCurrency() != null && !event.getPlanningCurrency().isBlank()) {
            b.setCurrency(event.getPlanningCurrency());
        }
        return b;
    }

    private Event requireEvent(UUID eventId) {
        return eventPort.findEventById(eventId)
            .filter(event -> tenantContext.getOrganizationId().equals(event.getOrganizationId()))
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(
            eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }
}
