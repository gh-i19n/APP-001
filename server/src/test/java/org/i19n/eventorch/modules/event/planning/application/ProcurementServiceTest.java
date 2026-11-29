package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpCandidate;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpProposal;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpCandidateStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpProposalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Verifies the new RFP workflow remains independent from legacy service
 * requirements.
 */
class ProcurementServiceTest {

    private final ProcurementPort procurementPort = mock(ProcurementPort.class);
    private final CoordinationCommercialPort commercialPort = mock(CoordinationCommercialPort.class);
    private final PackageCommercialService packageCommercialService = mock(PackageCommercialService.class);
    private final EventCollaborationPort eventPort = mock(EventCollaborationPort.class);
    private final ProviderCatalogPort providerCatalogPort = mock(ProviderCatalogPort.class);
    private final TenantContext tenantContext = mock(TenantContext.class);
    private final ApplicationTime applicationTime = mock(ApplicationTime.class);
    private ProcurementService service;
    private Event event;
    private DeliveryPackage deliveryPackage;
    private ServiceEngagement engagement;

    /** Builds one event/package/service boundary used by each focused test. */
    @BeforeEach
    void setUp() {
        service = new ProcurementService(
                procurementPort,
                commercialPort,
                packageCommercialService,
                eventPort,
                providerCatalogPort,
                tenantContext, null, null, applicationTime);
        when(applicationTime.now()).thenReturn(Instant.parse("2027-01-01T00:00:00Z"));
        UUID organizationId = UUID.randomUUID();
        event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(UUID.randomUUID());
        deliveryPackage.setEventId(event.getId());
        engagement = new ServiceEngagement();
        engagement.setId(UUID.randomUUID());
        engagement.setDeliveryPackageId(deliveryPackage.getId());
        engagement.setSourcingRoute(ServiceSourcingRoute.RFP);
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug("event", organizationId))
                .thenReturn(Optional.of(event));
        when(commercialPort.findPackageByIdAndEventId(
                deliveryPackage.getId(), event.getId()))
                .thenReturn(Optional.of(deliveryPackage));
        when(commercialPort.findEngagementByIdAndPackageId(
                engagement.getId(), deliveryPackage.getId()))
                .thenReturn(Optional.of(engagement));
    }

    /**
     * Confirms RFP preparation stores package service identity and no vendor state.
     */
    @Test
    void createsDraftBeneathPackageServiceNeed() {
        when(procurementPort.findActiveRfpByEngagementId(engagement.getId()))
                .thenReturn(Optional.empty());
        when(procurementPort.saveRfp(any())).thenAnswer(invocation -> {
            ProcurementRfp saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        ProcurementRfp created = service.createRfp(
                "event",
                deliveryPackage.getId(),
                engagement.getId(),
                new ProcurementService.CreateRfpCommand(
                        "Venue RFP", "Venue scope", "Experience and value", null));

        assertThat(created.getDeliveryPackageId()).isEqualTo(deliveryPackage.getId());
        assertThat(created.getServiceEngagementId()).isEqualTo(engagement.getId());
        assertThat(created.getStatus()).isEqualTo(ProcurementRfpStatus.DRAFT);
        assertThat(created.getIssuedAt()).isNull();
    }

    /** A planner can undo a shortlist choice while the supplier is not invited. */
    @Test
    void removesCandidateBeforeInvitation() {
        ProcurementRfp rfp = shortlistRfp();
        RfpCandidate candidate = shortlistedCandidate(rfp);
        when(procurementPort.findRfpByIdAndEventId(rfp.getId(), event.getId()))
                .thenReturn(Optional.of(rfp));
        when(procurementPort.findCandidateByIdAndRfpId(candidate.getId(), rfp.getId()))
                .thenReturn(Optional.of(candidate));
        when(procurementPort.findProposalsByRfpId(rfp.getId())).thenReturn(java.util.List.of());

        service.removeShortlistedCandidate("event", rfp.getId(), candidate.getId());

        verify(procurementPort).deleteCandidate(candidate);
    }

    /** Invitation history is retained; an invited candidate must be revoked instead. */
    @Test
    void keepsCandidateOnceInvitationHasBeenSent() {
        ProcurementRfp rfp = shortlistRfp();
        RfpCandidate candidate = shortlistedCandidate(rfp);
        candidate.setStatus(RfpCandidateStatus.INVITED);
        when(procurementPort.findRfpByIdAndEventId(rfp.getId(), event.getId()))
                .thenReturn(Optional.of(rfp));
        when(procurementPort.findCandidateByIdAndRfpId(candidate.getId(), rfp.getId()))
                .thenReturn(Optional.of(candidate));

        assertThatThrownBy(() ->
                service.removeShortlistedCandidate("event", rfp.getId(), candidate.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("before an invitation is sent");
        verify(procurementPort, never()).deleteCandidate(any());
    }

    private ProcurementRfp shortlistRfp() {
        ProcurementRfp rfp = new ProcurementRfp();
        rfp.setId(UUID.randomUUID());
        rfp.setEventId(event.getId());
        rfp.setDeliveryPackageId(deliveryPackage.getId());
        rfp.setServiceEngagementId(engagement.getId());
        rfp.setStatus(ProcurementRfpStatus.ISSUED);
        return rfp;
    }

    private RfpCandidate shortlistedCandidate(ProcurementRfp rfp) {
        RfpCandidate candidate = new RfpCandidate();
        candidate.setId(UUID.randomUUID());
        candidate.setRfpId(rfp.getId());
        candidate.setProviderId(UUID.randomUUID());
        candidate.setStatus(RfpCandidateStatus.SHORTLISTED);
        return candidate;
    }

    /**
     * Confirms award binds only the recommended proposal's provider to the service
     * need.
     */
    @Test
    void awardsRecommendedProposalToServiceNeed() {
        ProcurementRfp rfp = new ProcurementRfp();
        rfp.setId(UUID.randomUUID());
        rfp.setEventId(event.getId());
        rfp.setDeliveryPackageId(deliveryPackage.getId());
        rfp.setServiceEngagementId(engagement.getId());
        rfp.setStatus(ProcurementRfpStatus.RECOMMENDED);
        RfpCandidate candidate = new RfpCandidate();
        candidate.setId(UUID.randomUUID());
        candidate.setRfpId(rfp.getId());
        candidate.setProviderId(UUID.randomUUID());
        RfpProposal proposal = new RfpProposal();
        proposal.setId(UUID.randomUUID());
        proposal.setRfpId(rfp.getId());
        proposal.setCandidateId(candidate.getId());
        proposal.setProposedAmount(BigDecimal.TEN);
        proposal.setCurrency("GBP");
        proposal.setStatus(RfpProposalStatus.RECOMMENDED);
        CommercialBudget budget = new CommercialBudget();
        budget.setId(UUID.randomUUID());
        budget.setCurrency("GBP");
        PackageAllocation allocation = new PackageAllocation();
        allocation.setId(UUID.randomUUID());
        allocation.setDeliveryPackageId(deliveryPackage.getId());
        allocation.setAmount(BigDecimal.valueOf(100));
        allocation.setFundingTreatment(PackageBudgetTreatment.CONTROLLED_BUDGET);
        CommercialLedgerEntry quote = new CommercialLedgerEntry();
        quote.setId(UUID.randomUUID());
        quote.setDeliveryPackageId(deliveryPackage.getId());
        quote.setServiceEngagementId(engagement.getId());
        quote.setEntryType(CommercialLedgerEntryType.SUPPLIER_QUOTE);
        quote.setStatus(CommercialLedgerStatus.APPROVED);
        quote.setReference("RFP-PROPOSAL:" + proposal.getId());
        when(procurementPort.findRfpByIdAndEventId(rfp.getId(), event.getId()))
                .thenReturn(Optional.of(rfp));
        when(procurementPort.findProposalByIdAndRfpId(proposal.getId(), rfp.getId()))
                .thenReturn(Optional.of(proposal));
        when(procurementPort.findCandidateByIdAndRfpId(candidate.getId(), rfp.getId()))
                .thenReturn(Optional.of(candidate));
        when(procurementPort.saveProposal(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(commercialPort.findBudgetByEventId(event.getId()))
                .thenReturn(Optional.of(budget));
        when(commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId()))
                .thenReturn(java.util.List.of(allocation));
        when(commercialPort.findLedgerEntriesByBudgetId(budget.getId()))
                .thenReturn(java.util.List.of(quote));

        RfpProposal awarded = service.award(
                "event", rfp.getId(), proposal.getId());

        assertThat(awarded.getStatus()).isEqualTo(RfpProposalStatus.AWARDED);
        assertThat(engagement.getProviderId()).isEqualTo(candidate.getProviderId());
        assertThat(engagement.getLifecycleStatus()).isEqualTo(ServiceEngagementStatus.AWARDED);
        verify(commercialPort).saveEngagement(engagement);
        verify(procurementPort).saveRfp(rfp);
    }
}
