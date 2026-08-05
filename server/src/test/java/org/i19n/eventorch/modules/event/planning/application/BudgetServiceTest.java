package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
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
    @Mock
    private org.i19n.eventorch.modules.event.planning.application.port.CostCategoryPort costCategoryPort;
    // Real, not mocked: the planning-package arithmetic is a pure function, and
    // stubbing it would hide whether the budget actually reports it.
    private final org.i19n.eventorch.modules.event.planning.application.extraction.ControlAccountCalculator
        controlAccountCalculator =
        new org.i19n.eventorch.modules.event.planning.application.extraction.ControlAccountCalculator();

    private BudgetService newService() {
        return new BudgetService(
            budgetPort,
            serviceRequirementPort,
            costCategoryPort,
            controlAccountCalculator,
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("7000000"), null, null, null)
        );

        ArgumentCaptor<EventBudget> savedBudget = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(savedBudget.capture());
        assertThat(savedBudget.getValue().getTotalAmount()).isEqualByComparingTo("7000000");
        assertThat(event.getPlanningBudget()).isEqualByComparingTo("7000000");
    }

    /**
     * A budget line belongs to exactly one control account, and that is what makes
     * an overrun attributable. Funding a service from a line budgeted under a
     * different capability is how the Budget page and the Master Plan came to
     * disagree about the same work.
     */
    @Test
    void linkingAServiceToALineUnderAnotherCapabilityIsRejected() {
        BudgetService service = newService();
        LinkFixture fixture = new LinkFixture();
        fixture.stubCommon();
        fixture.line.setCapabilityType(EventCapability.PROGRAMME_AND_EXPERIENCE);
        fixture.stubCapabilityLabels();

        org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> service.linkService(fixture.eventId, fixture.serviceId, fixture.lineId))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Programme & experience")
            .hasMessageContaining("Venue & production");

        verify(serviceRequirementPort, never()).saveServiceRequirement(any());
    }

    @Test
    void linkingAServiceToALineUnderItsOwnCapabilityIsAllowed() {
        BudgetService service = newService();
        LinkFixture fixture = new LinkFixture();
        fixture.stubCommon();
        fixture.line.setCapabilityType(EventCapability.VENUE_AND_PRODUCTION);

        service.linkService(fixture.eventId, fixture.serviceId, fixture.lineId);

        verify(serviceRequirementPort).saveServiceRequirement(fixture.service);
        assertThat(fixture.service.getBudgetLineId()).isEqualTo(fixture.lineId);
    }

    /**
     * An unplaced line is the undecomposed state a planning package describes, not
     * a violation, so it can still fund anything until the planner places it.
     */
    @Test
    void anUnplacedLineCanStillFundAnyService() {
        BudgetService service = newService();
        LinkFixture fixture = new LinkFixture();
        fixture.stubCommon();
        fixture.line.setCapabilityType(null);

        service.linkService(fixture.eventId, fixture.serviceId, fixture.lineId);

        verify(serviceRequirementPort).saveServiceRequirement(fixture.service);
    }

    /**
     * A service the planner has not yet filed under a capability is the same
     * permissive state from the other side of the link.
     */
    @Test
    void anUnplacedServiceCanStillBeFundedByAnyLine() {
        BudgetService service = newService();
        LinkFixture fixture = new LinkFixture();
        fixture.stubCommon();
        fixture.service.setCapabilityType(null);
        fixture.line.setCapabilityType(EventCapability.PROGRAMME_AND_EXPERIENCE);

        service.linkService(fixture.eventId, fixture.serviceId, fixture.lineId);

        verify(serviceRequirementPort).saveServiceRequirement(fixture.service);
    }

    /** Shared setup for the service-to-line link cases. */
    private final class LinkFixture {
        final UUID orgId = UUID.randomUUID();
        final UUID eventId = UUID.randomUUID();
        final UUID budgetId = UUID.randomUUID();
        final UUID planId = UUID.randomUUID();
        final UUID serviceId = UUID.randomUUID();
        final UUID lineId = UUID.randomUUID();
        final ServiceRequirement service = new ServiceRequirement();
        final BudgetLine line = new BudgetLine();

        void stubCommon() {
            Event event = new Event();
            event.setId(eventId);
            event.setOrganizationId(orgId);

            EventBudget budget = new EventBudget();
            budget.setId(budgetId);
            budget.setEventId(eventId);

            service.setId(serviceId);
            service.setPlanId(planId);
            service.setCapabilityType(EventCapability.VENUE_AND_PRODUCTION);

            line.setId(lineId);
            line.setEventBudgetId(budgetId);
            line.setLabel("Production and AV");

            when(tenantContext.getOrganizationId()).thenReturn(orgId);
            when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
            when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(budget));
            when(budgetPort.findBudgetLineById(lineId)).thenReturn(Optional.of(line));
            when(serviceRequirementPort.findServiceRequirementById(serviceId))
                .thenReturn(Optional.of(service));
        }

        /**
         * Names come from the chart of accounts, so the rejection message quotes
         * whatever the Budget page shows rather than a second copy in Java.
         */
        void stubCapabilityLabels() {
            when(costCategoryPort.findCostCategoryByCode(orgId, "VENUE_AND_PRODUCTION"))
                .thenReturn(Optional.of(costCategory("Venue & production")));
            when(costCategoryPort.findCostCategoryByCode(orgId, "PROGRAMME_AND_EXPERIENCE"))
                .thenReturn(Optional.of(costCategory("Programme & experience")));
        }

        private org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory costCategory(
                String displayName) {
            var category = new org.i19n.eventorch.modules.event.planning.domain.planning.CostCategory();
            category.setDisplayName(displayName);
            return category;
        }
    }

    /**
     * Notes was set unconditionally while every sibling field was null-guarded, so
     * a request that simply omitted it wiped whatever the planner had written.
     */
    @Test
    void omittingNotesDoesNotWipeTheOnesAlreadyThere() {
        BudgetService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);

        EventBudget existing = new EventBudget();
        existing.setId(UUID.randomUUID());
        existing.setEventId(eventId);
        existing.setNotes("Client confirmed the venue deposit is non-refundable.");

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(existing));
        when(budgetPort.saveBudget(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.upsertBudget(eventId, new BudgetService.UpsertBudgetCommand(
            new BigDecimal("500000"), null, null, null));

        ArgumentCaptor<EventBudget> captor = ArgumentCaptor.forClass(EventBudget.class);
        verify(budgetPort).saveBudget(captor.capture());
        assertThat(captor.getValue().getNotes())
            .isEqualTo("Client confirmed the venue deposit is non-refundable.");
        assertThat(captor.getValue().getTotalAmount()).isEqualByComparingTo("500000");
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("1"), null, null, null)
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("locked");

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.addLine(
            eventId,
            new BudgetService.AddLineCommand("Venue", null, null, BigDecimal.ONE, 0, null)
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
            new BudgetService.UpsertBudgetCommand(new BigDecimal("1"), null, null, null)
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
