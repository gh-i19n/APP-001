package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.application.extraction.ContingencyCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlAccountCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CostCategoryPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BudgetService {

    private final BudgetPort budgetPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CostCategoryPort costCategoryPort;
    private final ControlAccountCalculator controlAccountCalculator;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    // Repository (not ApprovalService) on purpose: ApprovalService depends on
    // BudgetEstimateService which depends on this class — injecting the service
    // here would close a dependency cycle. ApprovalService itself already sets
    // the repository-in-application-layer precedent.
    private final ApprovalRepository approvalRepository;
    private final TenantContext tenantContext;

    /**
     * A budget, its lines, and which services each line funds.
     *
     * `servicesByLineId` answers a question the budget alone cannot: the funding
     * link is stored on the service and points at the line, so without this the
     * Budget page cannot distinguish a line that funds real work from one that
     * funds nothing yet. Lines with no services are simply absent from the map.
     */
    public record BudgetWithLines(
        EventBudget budget,
        List<BudgetLine> lines,
        Map<UUID, List<ServiceRequirement>> servicesByLineId,
        Map<UUID, ControlAccountCalculator.LineDecomposition> decompositionsByLineId
    ) {
        /**
         * Callers that only reshape the budget itself (seeding lines from an
         * estimate, reopening an approved budget) use this and let the next
         * `getBudget` resolve the links, rather than each re-running the query.
         */
        public BudgetWithLines(EventBudget budget, List<BudgetLine> lines) {
            this(budget, lines, Map.of(), Map.of());
        }
    }

    /**
     * Total budget and currency remain planner-editable here — this is the same
     * canonical record the Event details form and UOB "Planning budget" section
     * edit. Contingency is deliberately absent: it is non-negotiable, so it is
     * never set by hand — only {@link ContingencyCalculator}'s deterministic
     * floor (at estimate generation/edit) and the approved-estimate import
     * bridge may write {@code contingencyAmount}.
     */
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
        BigDecimal allocatedAmount,
        Integer sortOrder,
        String notes
    ) {}

    public record UpdateLineCommand(
        String label,
        String category,
        EventCapability capabilityType,
        BigDecimal allocatedAmount,
        Integer sortOrder,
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
        Map<UUID, List<ServiceRequirement>> services = servicesByLineId(lines);
        return new BudgetWithLines(budget, lines, services, decompositionsByLineId(lines, services));
    }

    /**
     * Groups the services funded by the given lines, keyed by budget line id.
     *
     * One query for all lines rather than one per line. Skips the query entirely
     * for an empty budget, because `IN ()` is not valid SQL.
     */
    private Map<UUID, List<ServiceRequirement>> servicesByLineId(List<BudgetLine> lines) {
        if (lines.isEmpty()) return Map.of();
        List<UUID> lineIds = lines.stream().map(BudgetLine::getId).filter(Objects::nonNull).toList();
        if (lineIds.isEmpty()) return Map.of();
        return serviceRequirementPort.findByBudgetLineIdIn(lineIds).stream()
            .collect(Collectors.groupingBy(ServiceRequirement::getBudgetLineId));
    }

    /**
     * Works out what each line has left undecomposed, delegating to the canonical
     * calculator rather than summing here — a second copy of that arithmetic would
     * be free to drift from the one the rest of the app reports.
     */
    private Map<UUID, ControlAccountCalculator.LineDecomposition> decompositionsByLineId(
            List<BudgetLine> lines,
            Map<UUID, List<ServiceRequirement>> services) {
        Map<UUID, ControlAccountCalculator.LineDecomposition> byLine = new java.util.LinkedHashMap<>();
        for (BudgetLine line : lines) {
            byLine.put(line.getId(), controlAccountCalculator.decompose(
                line, services.getOrDefault(line.getId(), List.of())));
        }
        return Map.copyOf(byLine);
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
        assertMutable(budget);
        if (cmd.totalAmount() != null) budget.setTotalAmount(cmd.totalAmount());
        if (cmd.currency() != null && !cmd.currency().isBlank()) budget.setCurrency(cmd.currency());
        if (cmd.status() != null) budget.setStatus(cmd.status());
        // Null-guarded like every sibling field. It was set unconditionally, so a
        // request that simply omitted notes wiped whatever the planner had written.
        if (cmd.notes() != null) budget.setNotes(cmd.notes());
        EventBudget saved = budgetPort.saveBudget(budget);
        // Keep the event's legacy planning fields in lock-step with the
        // canonical EventBudget (event is downstream). The budget is a single
        // source of truth once seeded from the UOB on confirm, so a Budget-page
        // edit never reconciles back against the UOB — that reverse loop was the
        // source of false form-vs-UOB contradictions.
        mirrorToEvent(event, saved);
        collaborationService.trackActivity(
            event.getOrganizationId(), eventId, "BUDGET_UPDATED",
            EventCollaborationService.EVENT_BUDGET, saved.getId(),
            tenantContext.getUserId(), "Event budget updated", null);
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
        // Listener path (UOB confirm / event-form mirror): skip silently rather
        // than fail the caller's transaction when the budget is not mutable.
        if (!isMutable(budget)) {
            log.info("Skipping budget sync for event {}: budget is locked or out for approval",
                eventId);
            return;
        }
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
     * actually changed.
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
        assertMutable(budget);
        BudgetLine line = new BudgetLine();
        line.setEventBudgetId(budget.getId());
        line.setLabel(cmd.label());
        line.setCategory(cmd.category());
        line.setCapabilityType(cmd.capabilityType());
        line.setAllocatedAmount(cmd.allocatedAmount() != null ? cmd.allocatedAmount() : BigDecimal.ZERO);
        line.setSortOrder(cmd.sortOrder() != null
            ? cmd.sortOrder()
            : budgetPort.findBudgetLines(budget.getId()).size());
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
        assertMutable(budget);
        BudgetLine line = budgetPort.findBudgetLineById(lineId)
            .filter(l -> l.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found: " + lineId));
        if (cmd.label() != null && !cmd.label().isBlank()) line.setLabel(cmd.label());
        if (cmd.category() != null) line.setCategory(cmd.category());
        if (cmd.capabilityType() != null) line.setCapabilityType(cmd.capabilityType());
        if (cmd.allocatedAmount() != null) line.setAllocatedAmount(cmd.allocatedAmount());
        if (cmd.sortOrder() != null) line.setSortOrder(cmd.sortOrder());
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
        assertMutable(budget);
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
        assertSameControlAccount(service, line);
        service.setBudgetLineId(budgetLineId);
        serviceRequirementPort.saveServiceRequirement(service);
    }

    /**
     * Refuses to fund a service from a line budgeted under a different capability.
     *
     * A budget line belongs to exactly one control account, and that is what makes
     * an overrun attributable: if a line could pay for work under two headings, an
     * overspend would belong to neither.
     *
     * <p>This check used to compare a lane to a lane and needed two lookups to do
     * it, because the money was filed by capability while the work was filed by
     * lane — the very mismatch that let the Budget page and the Master Plan
     * disagree about the same work. Both sides now carry the same
     * {@link EventCapability}, so the rule is a direct comparison with nothing to
     * reconcile.
     *
     * <p>Only checked when both sides are placed. A line or service the planner
     * has not yet filed under a capability can still be linked — that is the
     * undecomposed state the planning package describes, not a violation.
     */
    private void assertSameControlAccount(ServiceRequirement service, BudgetLine line) {
        EventCapability lineCapability = line.getCapabilityType();
        EventCapability serviceCapability = service.getCapabilityType();
        if (lineCapability == null || serviceCapability == null || lineCapability == serviceCapability) {
            return;
        }
        throw new IllegalArgumentException(
            "\"" + line.getLabel() + "\" is budgeted to "
                + capabilityLabel(lineCapability)
                + ", but this service is delivered under "
                + capabilityLabel(serviceCapability)
                + ". Move the service, or fund it from a line under its own capability.");
    }

    /**
     * The planner-facing name of a capability, read from the chart of accounts.
     *
     * The display names live in {@code cost_categories} so a tenant can rename a
     * heading; keeping a second copy in Java would let the rejection message
     * disagree with the Budget page it refers to. Falls back to the raw code if
     * the row is missing, because a lookup miss must not swallow a real
     * validation error.
     */
    private String capabilityLabel(EventCapability capability) {
        return costCategoryPort
            .findCostCategoryByCode(tenantContext.getOrganizationId(), capability.name())
            .map(CostCategory::getDisplayName)
            .orElse(capability.name());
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

    /**
     * Structural budget mutations are blocked while the budget is LOCKED
     * (approved — reopen to amend) or out for a BUDGET approval (withdraw to
     * edit, so what the client reviews always equals the live budget).
     * Approved BUDGET_CHANGE financial records remain the sanctioned mutation
     * path for a locked budget, and service↔line links stay editable.
     */
    private void assertMutable(EventBudget budget) {
        if (budget.getStatus() == BudgetStatus.LOCKED) {
            throw new IllegalArgumentException(
                "Budget is locked; reopen it to make changes.");
        }
        if (hasPendingBudgetApproval(budget)) {
            throw new IllegalArgumentException(
                "Budget is out for approval; withdraw the request to edit it.");
        }
    }

    private boolean isMutable(EventBudget budget) {
        return budget.getStatus() != BudgetStatus.LOCKED && !hasPendingBudgetApproval(budget);
    }

    private boolean hasPendingBudgetApproval(EventBudget budget) {
        return budget.getEventId() != null
            && approvalRepository.existsByEventIdAndSubjectTypeAndStatus(
                budget.getEventId(), ApprovalSubjectType.BUDGET, ApprovalStatus.SENT);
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
