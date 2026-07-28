package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Verifies package budget purposes cannot silently drift outside package scope. */
class PackageCommercialServiceTest {

    private final CoordinationCommercialPort commercialPort =
        mock(CoordinationCommercialPort.class);
    private final EventCollaborationPort eventPort = mock(EventCollaborationPort.class);
    private final EventCollaborationService collaborationService =
        mock(EventCollaborationService.class);
    private final CommercialPositionCalculator calculator =
        mock(CommercialPositionCalculator.class);
    private final TenantContext tenantContext = mock(TenantContext.class);
    private PackageCommercialService service;
    private DeliveryPackage deliveryPackage;

    /** Builds a venue package and its commercial boundary for each test. */
    @BeforeEach
    void setUp() {
        service = new PackageCommercialService(
            commercialPort,
            eventPort,
            collaborationService,
            calculator,
            tenantContext
        );
        UUID organizationId = UUID.randomUUID();
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(UUID.randomUUID());
        deliveryPackage.setEventId(event.getId());
        deliveryPackage.setName("Venue and site readiness");
        deliveryPackage.setOutcome("A safe and accessible event venue.");
        deliveryPackage.setScope("Venue booking, room access, safety, and handover.");
        CommercialBudget budget = new CommercialBudget();
        budget.setId(UUID.randomUUID());
        budget.setEventId(event.getId());
        budget.setCurrency("NGN");
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug("event", organizationId))
            .thenReturn(Optional.of(event));
        when(commercialPort.findPackageByIdAndEventId(
            deliveryPackage.getId(), event.getId()))
            .thenReturn(Optional.of(deliveryPackage));
        when(commercialPort.findBudgetByEventId(event.getId()))
            .thenReturn(Optional.of(budget));
    }

    /** Rejects unrelated registration spend when no scope justification is supplied. */
    @Test
    void rejectsUnexplainedBudgetPurposeOutsidePackageScope() {
        var command = new PackageCommercialService.CreateAllocationCommand(
            "Registration platform",
            PackageBudgetTreatment.SPONSORED,
            BigDecimal.TEN,
            null
        );

        assertThatThrownBy(() ->
            service.allocate("event", deliveryPackage.getId(), command))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("supports the package scope");
    }

    /** Requires an audit explanation before changing an existing purpose. */
    @Test
    void rejectsBudgetRevisionWithoutReason() {
        var allocation = new PackageAllocation();
        allocation.setId(UUID.randomUUID());
        allocation.setDeliveryPackageId(deliveryPackage.getId());
        allocation.setLabel("Venue booking");
        allocation.setFundingTreatment(PackageBudgetTreatment.SPONSORED);
        allocation.setAmount(BigDecimal.TEN);
        when(commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId()))
            .thenReturn(List.of(allocation));
        var command = new PackageCommercialService.UpdateAllocationCommand(
            "Venue booking",
            PackageBudgetTreatment.SPONSORED,
            BigDecimal.ONE,
            null,
            ""
        );

        assertThatThrownBy(() -> service.reviseAllocation(
            "event", deliveryPackage.getId(), allocation.getId(), command))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("why the package budget changed");
    }
}
