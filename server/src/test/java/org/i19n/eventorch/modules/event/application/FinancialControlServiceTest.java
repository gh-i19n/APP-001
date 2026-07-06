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
