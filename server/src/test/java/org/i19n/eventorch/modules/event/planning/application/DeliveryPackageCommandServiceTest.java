package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageDependencyGraphValidator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Verifies planners can correct package setup decisions after creation. */
class DeliveryPackageCommandServiceTest {

    private final CoordinationCommercialPort commercialPort =
        mock(CoordinationCommercialPort.class);
    private final EventCollaborationPort eventPort = mock(EventCollaborationPort.class);
    private final EventTeamMemberPort teamMemberPort = mock(EventTeamMemberPort.class);
    private final EventCollaborationService collaborationService =
        mock(EventCollaborationService.class);
    private final PackageDependencyGraphValidator graphValidator =
        mock(PackageDependencyGraphValidator.class);
    private final PackageCommercialService packageCommercialService =
        mock(PackageCommercialService.class);
    private final PackageDeliveryService packageDeliveryService =
        mock(PackageDeliveryService.class);
    private final CoordinationInitializationService initializationService =
        mock(CoordinationInitializationService.class);
    private final TenantContext tenantContext = mock(TenantContext.class);
    private DeliveryPackageCommandService service;
    private Event event;
    private DeliveryPackage deliveryPackage;

    @BeforeEach
    void setUp() {
        service = new DeliveryPackageCommandService(
            commercialPort,
            eventPort,
            teamMemberPort,
            collaborationService,
            graphValidator,
            packageCommercialService,
            packageDeliveryService,
            initializationService,
            tenantContext
        );
        UUID organizationId = UUID.randomUUID();
        event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(UUID.randomUUID());
        deliveryPackage.setEventId(event.getId());
        deliveryPackage.setName("Venue readiness");
        deliveryPackage.setLifecycleStatus(DeliveryPackageStatus.PLANNED);
        deliveryPackage.setDeliveryStrategy(DeliveryStrategy.UNDECIDED);
        deliveryPackage.setBudgetTreatment(PackageBudgetTreatment.TO_BE_ESTIMATED);

        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug("event", organizationId))
            .thenReturn(Optional.of(event));
        when(commercialPort.findPackageByIdAndEventId(
            deliveryPackage.getId(), event.getId()))
            .thenReturn(Optional.of(deliveryPackage));
        when(commercialPort.savePackage(any())).thenAnswer(invocation ->
            invocation.getArgument(0));
    }

    @Test
    void updatesDeliveryAndFundingSetupTogether() {
        DeliveryPackage saved = service.updateSetup(
            "event",
            deliveryPackage.getId(),
            new DeliveryPackageCommandService.UpdatePackageSetupCommand(
                DeliveryStrategy.EXTERNAL,
                PackageBudgetTreatment.CONTROLLED_BUDGET
            )
        );

        assertThat(saved.getDeliveryStrategy()).isEqualTo(DeliveryStrategy.EXTERNAL);
        assertThat(saved.getBudgetTreatment())
            .isEqualTo(PackageBudgetTreatment.CONTROLLED_BUDGET);
    }
}
