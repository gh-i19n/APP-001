package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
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

/** Verifies provider corrections preserve records instead of reversing status silently. */
class PackageDeliveryServiceTest {

    private final CoordinationCommercialPort commercialPort =
        mock(CoordinationCommercialPort.class);
    private final EventCollaborationPort eventPort = mock(EventCollaborationPort.class);
    private final EventTeamMemberPort teamMemberPort = mock(EventTeamMemberPort.class);
    private final EventCollaborationService collaborationService =
        mock(EventCollaborationService.class);
    private final AdvanceDeliveryLifecycleService advanceLifecycle =
        mock(AdvanceDeliveryLifecycleService.class);
    private final TenantContext tenantContext = mock(TenantContext.class);
    private PackageDeliveryService service;
    private DeliveryPackage deliveryPackage;
    private ServiceEngagement engagement;

    /** Builds an awarded provider service that can be cancelled with an audit reason. */
    @BeforeEach
    void setUp() {
        service = new PackageDeliveryService(
            commercialPort,
            eventPort,
            teamMemberPort,
            collaborationService,
            advanceLifecycle,
            tenantContext
        );
        UUID organizationId = UUID.randomUUID();
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setOrganizationId(organizationId);
        deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(UUID.randomUUID());
        deliveryPackage.setEventId(event.getId());
        engagement = new ServiceEngagement();
        engagement.setId(UUID.randomUUID());
        engagement.setDeliveryPackageId(deliveryPackage.getId());
        engagement.setName("Venue provider");
        engagement.setLifecycleStatus(ServiceEngagementStatus.AWARDED);
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        when(eventPort.findEventByIdOrSlug("event", organizationId))
            .thenReturn(Optional.of(event));
        when(commercialPort.findPackageByIdAndEventId(
            deliveryPackage.getId(), event.getId()))
            .thenReturn(Optional.of(deliveryPackage));
        when(commercialPort.findEngagementByIdAndPackageId(
            engagement.getId(), deliveryPackage.getId()))
            .thenReturn(Optional.of(engagement));
        when(commercialPort.saveEngagement(any())).thenAnswer(invocation ->
            invocation.getArgument(0));
    }

    /** Cancels the active service while retaining the same engagement identity. */
    @Test
    void cancelsProviderServiceWithoutDeletingHistory() {
        ServiceEngagement cancelled = service.cancelEngagement(
            "event",
            deliveryPackage.getId(),
            engagement.getId(),
            "Venue scope moved to a replacement package."
        );

        assertThat(cancelled.getId()).isEqualTo(engagement.getId());
        assertThat(cancelled.getLifecycleStatus())
            .isEqualTo(ServiceEngagementStatus.CANCELLED);
        assertThat(cancelled.isActive()).isFalse();
    }
}
