package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;

@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

    @Mock
    private BudgetPort budgetPort;
    @Mock
    private ServiceRequirementPort serviceRequirementPort;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private ApprovalRepository approvalRepository;
    @Mock
    private TenantContext tenantContext;

    private BudgetService newService() {
        return new BudgetService(
            budgetPort,
            serviceRequirementPort,
            eventPort,
            collaborationService,
            approvalRepository,
            tenantContext
        );
    }

    @Test
    void getBudgetSeedsDraftFromLegacyEventFieldsWhenNoBudgetExistsYet() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("15000.00"));
        event.setPlanningCurrency("EUR");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());

        BudgetService.BudgetWithLines result = service.getBudget(eventId);

        assertThat(result.budget().getTotalAmount()).isEqualByComparingTo("15000.00");
        assertThat(result.budget().getCurrency()).isEqualTo("EUR");
        assertThat(result.lines()).isEmpty();
    }

    @Test
    void getBudgetDoesNotOverwriteAnExistingBudgetRow() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("15000.00"));
        event.setPlanningCurrency("EUR");

        EventBudget existing = new EventBudget();
        existing.setId(budgetId);
        existing.setEventId(eventId);
        existing.setTotalAmount(new BigDecimal("42000.00"));
        existing.setCurrency("USD");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(existing));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());

        BudgetService.BudgetWithLines result = service.getBudget(eventId);

        assertThat(result.budget().getTotalAmount()).isEqualByComparingTo("42000.00");
        assertThat(result.budget().getCurrency()).isEqualTo("USD");
    }

    @Test
    void upsertBudgetSeedsFromLegacyEventFieldsThenAppliesTheRequestedChange() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("15000.00"));
        event.setPlanningCurrency("EUR");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        EventBudget saved = service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("20000.00"), null, null, "Updated", null)
        );

        assertThat(saved.getTotalAmount()).isEqualByComparingTo("20000.00");
        assertThat(saved.getCurrency()).isEqualTo("EUR");
        assertThat(saved.getNotes()).isEqualTo("Updated");
    }

    @Test
    void upsertBudgetMirrorsTheNewTotalBackOntoTheEvent() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("5000000"));
        event.setPlanningCurrency("NGN");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), null, null, null, null)
        );

        ArgumentCaptor<Event> eventCaptor = ArgumentCaptor.forClass(Event.class);
        verify(eventPort).saveEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().getPlanningBudget()).isEqualByComparingTo("7000000");
    }

    @Test
    void syncFromEventPlanningFieldsUpdatesAnExistingBudgetTotal() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("7000000"));
        event.setPlanningCurrency("NGN");

        EventBudget existing = new EventBudget();
        existing.setId(budgetId);
        existing.setEventId(eventId);
        existing.setTotalAmount(new BigDecimal("5000000"));
        existing.setCurrency("NGN");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(existing));
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        service.syncFromEventPlanningFields(eventId);

        ArgumentCaptor<EventBudget> budgetCaptor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(budgetCaptor.capture());
        assertThat(budgetCaptor.getValue().getTotalAmount()).isEqualByComparingTo("7000000");
    }

    @Test
    void syncFromEventPlanningFieldsIsANoOpWhenAlreadyInLockStep() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("7000000"));
        event.setPlanningCurrency("NGN");

        EventBudget existing = new EventBudget();
        existing.setId(budgetId);
        existing.setEventId(eventId);
        existing.setTotalAmount(new BigDecimal("7000000"));
        existing.setCurrency("NGN");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(existing));

        service.syncFromEventPlanningFields(eventId);

        verify(budgetPort, never()).saveBudget(any(EventBudget.class));
    }

    @Test
    void upsertBudgetPersistsTheBudgetAndMirrorsItOntoTheEvent() {
        // The Budget page owns the canonical EventBudget. A budget edit is a
        // one-way source of truth — it mirrors onto the event's legacy planning
        // fields but never reconciles back against the UOB, so it can no longer
        // raise a form-vs-UOB contradiction.
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("5000000"));
        event.setPlanningCurrency("NGN");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), null, null, null, null)
        );

        ArgumentCaptor<EventBudget> savedBudget = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(savedBudget.capture());
        assertThat(savedBudget.getValue().getTotalAmount()).isEqualByComparingTo("7000000");
        assertThat(event.getPlanningBudget()).isEqualByComparingTo("7000000");
    }

    @Test
    void upsertBudgetStoresContingencyAndRejectsNegativeValues() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        EventBudget saved = service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(null, null, null, null, new BigDecimal("4500"))
        );
        assertThat(saved.getContingencyAmount()).isEqualByComparingTo("4500");

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(null, null, null, null, new BigDecimal("-1"))
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Contingency");
    }

    @Test
    void lockedBudgetRejectsStructuralMutations() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        EventBudget locked = new EventBudget();
        locked.setId(budgetId);
        locked.setEventId(eventId);
        locked.setStatus(org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus.LOCKED);

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(locked));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("1"), null, null, null, null)
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("locked");

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.addLine(
            eventId,
            new BudgetService.AddLineCommand("Venue", null, null, null, BigDecimal.ONE, 0, null)
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("locked");

        verify(budgetPort, never()).saveBudget(any(EventBudget.class));
        verify(budgetPort, never()).saveBudgetLine(any());
    }

    @Test
    void pendingBudgetApprovalBlocksEditsUntilWithdrawn() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        EventBudget active = new EventBudget();
        active.setId(budgetId);
        active.setEventId(eventId);

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(active));
        when(approvalRepository.existsByEventIdAndSubjectTypeAndStatus(
            eventId,
            org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType.BUDGET,
            org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus.SENT))
            .thenReturn(true);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("1"), null, null, null, null)
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("out for approval");
    }

    @Test
    void syncFromEventPlanningFieldsSkipsSilentlyWhenBudgetIsLocked() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("9999"));

        EventBudget locked = new EventBudget();
        locked.setId(budgetId);
        locked.setEventId(eventId);
        locked.setTotalAmount(new BigDecimal("5000"));
        locked.setStatus(org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus.LOCKED);

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(locked));

        // Listener path: must skip without throwing and without saving.
        service.syncFromEventPlanningFields(eventId);

        verify(budgetPort, never()).saveBudget(any(EventBudget.class));
    }
}
