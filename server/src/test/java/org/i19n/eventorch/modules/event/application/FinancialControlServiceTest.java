package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.planning.application.FinancialControlService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.FinancialRecordPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.FinancialRecord;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FinancialControlServiceTest {

    @Mock
    private BudgetPort budgetPort;
    @Mock
    private FinancialRecordPort financialRecordPort;
    @Mock
    private ServiceRequirementPort serviceRequirementPort;
    @Mock
    private CorporateEventPlanPort planPort;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private TenantContext tenantContext;

    @InjectMocks
    private FinancialControlService service;

    @Test
    void acceptedVendorQuoteCreatesAnIdempotentCommitmentAndAllocation() {
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();
        UUID lineId = UUID.randomUUID();
        UUID proposalId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        EventBudget budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        ServiceRequirement requirement = new ServiceRequirement();
        requirement.setId(UUID.randomUUID());
        requirement.setServiceName("Venue hire");
        Proposal proposal = new Proposal();
        proposal.setId(proposalId);
        proposal.setTitle("Venue quote");
        proposal.setProposedAmount(new BigDecimal("25000"));

        when(financialRecordPort.findByProposalIdAndType(
            proposalId, FinancialRecordType.COMMITMENT)).thenReturn(Optional.empty());
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(budget));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of());
        when(budgetPort.saveBudgetLine(any())).thenAnswer(invocation -> {
            BudgetLine line = invocation.getArgument(0);
            line.setId(lineId);
            return line;
        });
        when(financialRecordPort.saveFinancialRecord(any()))
            .thenAnswer(invocation -> invocation.getArgument(0));

        service.recordAcceptedProposal(event, requirement, proposal, actorId);

        assertThat(requirement.getBudgetLineId()).isEqualTo(lineId);
        verify(serviceRequirementPort).saveServiceRequirement(requirement);
        ArgumentCaptor<BudgetLine> lineCaptor = ArgumentCaptor.forClass(BudgetLine.class);
        verify(budgetPort).saveBudgetLine(lineCaptor.capture());
        // Zero allocation on purpose: an unbudgeted commitment must surface as
        // variance, not silently absorb the full quote into the allocated total.
        assertThat(lineCaptor.getValue().getAllocatedAmount()).isEqualByComparingTo("0");
        ArgumentCaptor<FinancialRecord> captor =
            ArgumentCaptor.forClass(FinancialRecord.class);
        verify(financialRecordPort).saveFinancialRecord(captor.capture());
        assertThat(captor.getValue().getRecordType())
            .isEqualTo(FinancialRecordType.COMMITMENT);
        assertThat(captor.getValue().getStatus())
            .isEqualTo(FinancialRecordStatus.APPROVED);
        assertThat(captor.getValue().getAmount()).isEqualByComparingTo("25000");
    }

    @Test
    void snapshotRollsUpFinancialsPerLineAndPerCategory() {
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        EventBudget budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);

        BudgetLine venue = line(budgetId, "Ballroom", "Venue & Production", "50000", 0);
        BudgetLine mystery = line(budgetId, "Contingent extras", null, "0", 1);

        List<FinancialRecord> records = List.of(
            record(budgetId, venue.getId(), FinancialRecordType.COMMITMENT,
                FinancialRecordStatus.APPROVED, "48000"),
            record(budgetId, venue.getId(), FinancialRecordType.INVOICE,
                FinancialRecordStatus.ISSUED, "20000"),
            record(budgetId, venue.getId(), FinancialRecordType.PAYMENT,
                FinancialRecordStatus.PAID, "10000"),
            // DRAFT records must not count toward any rollup.
            record(budgetId, venue.getId(), FinancialRecordType.COMMITMENT,
                FinancialRecordStatus.DRAFT, "99999"),
            record(budgetId, mystery.getId(), FinancialRecordType.COMMITMENT,
                FinancialRecordStatus.APPROVED, "1500")
        );

        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(budget));
        when(budgetPort.findBudgetLines(budgetId)).thenReturn(List.of(venue, mystery));
        when(financialRecordPort.findFinancialRecords(budgetId)).thenReturn(records);

        FinancialControlService.FinancialSnapshot snapshot =
            service.getSnapshot(eventId.toString());

        assertThat(snapshot.lineRollups()).hasSize(2);
        FinancialControlService.LineRollup venueRollup = snapshot.lineRollups().get(0);
        assertThat(venueRollup.budgetLineId()).isEqualTo(venue.getId());
        assertThat(venueRollup.committed()).isEqualByComparingTo("48000");
        assertThat(venueRollup.invoiced()).isEqualByComparingTo("20000");
        assertThat(venueRollup.paid()).isEqualByComparingTo("10000");
        assertThat(venueRollup.outstanding()).isEqualByComparingTo("10000");
        assertThat(venueRollup.variance()).isEqualByComparingTo("-2000");
        assertThat(venueRollup.utilisation()).isEqualByComparingTo("0.9600");

        FinancialControlService.LineRollup mysteryRollup = snapshot.lineRollups().get(1);
        assertThat(mysteryRollup.committed()).isEqualByComparingTo("1500");
        assertThat(mysteryRollup.variance()).isEqualByComparingTo("1500");
        // Nothing allocated → utilisation is undefined, not infinite.
        assertThat(mysteryRollup.utilisation()).isNull();

        assertThat(snapshot.categoryRollups()).hasSize(2);
        FinancialControlService.CategoryRollup venueCategory = snapshot.categoryRollups().get(0);
        assertThat(venueCategory.category()).isEqualTo("Venue & Production");
        assertThat(venueCategory.lineCount()).isEqualTo(1);
        assertThat(venueCategory.allocated()).isEqualByComparingTo("50000");
        assertThat(venueCategory.variance()).isEqualByComparingTo("-2000");
        FinancialControlService.CategoryRollup uncategorised = snapshot.categoryRollups().get(1);
        assertThat(uncategorised.category()).isEqualTo("Uncategorised");
        assertThat(uncategorised.committed()).isEqualByComparingTo("1500");
    }

    @Test
    void contingencyDrawBeyondRemainingContingencyIsRejected() {
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        EventBudget budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        budget.setContingencyAmount(new BigDecimal("5000"));
        BudgetLine line = line(budgetId, "Generator", "Venue & Production", "0", 0);

        // 3000 of the 5000 contingency is already drawn.
        FinancialRecord priorDraw = record(budgetId, line.getId(),
            FinancialRecordType.BUDGET_CHANGE, FinancialRecordStatus.APPROVED, "3000");
        priorDraw.setFundingSource(
            org.i19n.eventorch.modules.event.planning.domain.enums.FundingSource.CONTINGENCY);

        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(budget));
        when(budgetPort.findBudgetLineById(line.getId())).thenReturn(Optional.of(line));
        when(financialRecordPort.findFinancialRecords(budgetId))
            .thenReturn(List.of(priorDraw));

        FinancialControlService.CreateRecordCommand command =
            new FinancialControlService.CreateRecordCommand(
                line.getId(), null, null, FinancialRecordType.BUDGET_CHANGE,
                FinancialRecordStatus.APPROVED, new BigDecimal("2500"),
                null, null, null, null,
                org.i19n.eventorch.modules.event.planning.domain.enums.FundingSource.CONTINGENCY);

        assertThatThrownBy(() -> service.createRecord(eventId.toString(), command))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("remaining contingency");
    }

    @Test
    void onlyBudgetChangesMayDrawFromContingency() {
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID budgetId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        EventBudget budget = new EventBudget();
        budget.setId(budgetId);
        budget.setEventId(eventId);
        BudgetLine line = line(budgetId, "Venue", null, "1000", 0);

        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug(eventId.toString(), organizationId))
            .thenReturn(Optional.of(event));
        when(budgetPort.findBudgetByEventId(eventId)).thenReturn(Optional.of(budget));
        when(budgetPort.findBudgetLineById(line.getId())).thenReturn(Optional.of(line));

        FinancialControlService.CreateRecordCommand command =
            new FinancialControlService.CreateRecordCommand(
                line.getId(), null, null, FinancialRecordType.INVOICE,
                null, new BigDecimal("100"), null, null, null, null,
                org.i19n.eventorch.modules.event.planning.domain.enums.FundingSource.CONTINGENCY);

        assertThatThrownBy(() -> service.createRecord(eventId.toString(), command))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Only budget changes");
    }

    private BudgetLine line(
        UUID budgetId, String label, String category, String allocated, int sortOrder) {
        BudgetLine line = new BudgetLine();
        line.setId(UUID.randomUUID());
        line.setEventBudgetId(budgetId);
        line.setLabel(label);
        line.setCategory(category);
        line.setAllocatedAmount(new BigDecimal(allocated));
        line.setSortOrder(sortOrder);
        return line;
    }

    private FinancialRecord record(
        UUID budgetId,
        UUID lineId,
        FinancialRecordType type,
        FinancialRecordStatus status,
        String amount
    ) {
        FinancialRecord record = new FinancialRecord();
        record.setId(UUID.randomUUID());
        record.setEventBudgetId(budgetId);
        record.setBudgetLineId(lineId);
        record.setRecordType(type);
        record.setStatus(status);
        record.setAmount(new BigDecimal(amount));
        return record;
    }

    @Test
    void rejectsFinancialAccessOutsideTheCurrentOrganization() {
        UUID organizationId = UUID.randomUUID();
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug("other-event", organizationId))
            .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getSnapshot("other-event"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessage("Event not found.");

        verify(budgetPort, never()).findBudgetByEventId(any());
    }
}
