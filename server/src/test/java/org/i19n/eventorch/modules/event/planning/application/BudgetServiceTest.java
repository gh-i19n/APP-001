package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.ApplyBriefUnderstandingEditService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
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
    private TenantContext tenantContext;
    @Mock
    private ApplyBriefUnderstandingEditService briefUnderstandingEditService;

    private BudgetService newService() {
        return new BudgetService(
            budgetPort,
            serviceRequirementPort,
            eventPort,
            collaborationService,
            tenantContext,
            briefUnderstandingEditService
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("20000.00"), null, null, "Updated")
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), null, null, null)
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
    void upsertBudgetReconcilesTheUobWhenTheMirroredTotalDivergesFromTheBrief() {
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), null, null, null)
        );

        verify(briefUnderstandingEditService).reconcileAfterEventDetailsUpdate(
            eq(eventId), eq(Set.of("planningBudget"))
        );
    }

    @Test
    void upsertBudgetDoesNotReconcileWhenTheMirrorIsAlreadyInLockStep() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setPlanningBudget(new BigDecimal("7000000"));
        event.setPlanningCurrency("NGN");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.empty());
        when(budgetPort.saveBudget(any(EventBudget.class))).thenAnswer(inv -> inv.getArgument(0));

        service.upsertBudget(
            eventId,
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), "NGN", null, null)
        );

        verify(briefUnderstandingEditService, never())
            .reconcileAfterEventDetailsUpdate(any(UUID.class), any());
    }
}
