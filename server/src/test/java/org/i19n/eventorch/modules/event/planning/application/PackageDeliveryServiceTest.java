package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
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
    private Event event;
    private DeliveryPackage deliveryPackage;
    private ServiceEngagement engagement;

    /** Builds an awarded provider service that can be cancelled with an audit reason. */
    @BeforeEach
    void setUp() {
        service = new PackageDeliveryService(
            commercialPort,
            null, eventPort,
            teamMemberPort,
            collaborationService,
            advanceLifecycle,
            null, null, tenantContext
        );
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

    /** Reassigns coordination without forcing the client to resend service details. */
    @Test
    void assignsProviderCoordinatorAsFocusedAction() {
        UUID packageMemberId = UUID.randomUUID();
        UUID teamMemberId = UUID.randomUUID();
        PackageTeamMember packageMember = new PackageTeamMember();
        packageMember.setId(packageMemberId);
        packageMember.setDeliveryPackageId(deliveryPackage.getId());
        packageMember.setTeamMemberId(teamMemberId);
        packageMember.setRole(PackageTeamRole.RESPONSIBLE);
        EventTeamMember coordinator = new EventTeamMember();
        coordinator.setId(teamMemberId);
        coordinator.setEventId(event.getId());
        coordinator.setUserId(UUID.randomUUID());

        when(commercialPort.findActivePackageTeamMember(
            deliveryPackage.getId(), packageMemberId))
            .thenReturn(Optional.of(packageMember));
        when(teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, event.getId()))
            .thenReturn(Optional.of(coordinator));

        ServiceEngagement updated = service.assignEngagementCoordinator(
            "event",
            deliveryPackage.getId(),
            engagement.getId(),
            packageMemberId
        );

        assertThat(updated.getCoordinatorPackageMemberId()).isEqualTo(packageMemberId);
        verify(commercialPort).saveEngagement(engagement);
    }

    /** Refuses a package manager who is not the person assigned to the output. */
    @Test
    void onlyAssignedOutputOwnerCanSubmitDeliverable() {
        UUID ownerUserId = UUID.randomUUID();
        UUID packageMemberId = UUID.randomUUID();
        UUID teamMemberId = UUID.randomUUID();
        PackageDeliverable deliverable = new PackageDeliverable();
        deliverable.setId(UUID.randomUUID());
        deliverable.setDeliveryPackageId(deliveryPackage.getId());
        deliverable.setOwnerPackageMemberId(packageMemberId);
        deliverable.setStatus(PackageDeliverableStatus.DEFINED);
        PackageTeamMember packageMember = new PackageTeamMember();
        packageMember.setId(packageMemberId);
        packageMember.setDeliveryPackageId(deliveryPackage.getId());
        packageMember.setTeamMemberId(teamMemberId);
        packageMember.setRole(PackageTeamRole.CONTRIBUTOR);
        EventTeamMember owner = new EventTeamMember();
        owner.setId(teamMemberId);
        owner.setEventId(event.getId());
        owner.setUserId(ownerUserId);

        when(tenantContext.getUserId()).thenReturn(UUID.randomUUID());
        when(commercialPort.findDeliverableByIdAndPackageId(
            deliverable.getId(), deliveryPackage.getId()))
            .thenReturn(Optional.of(deliverable));
        when(commercialPort.findActivePackageTeamMember(
            deliveryPackage.getId(), packageMemberId))
            .thenReturn(Optional.of(packageMember));
        when(teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, event.getId()))
            .thenReturn(Optional.of(owner));

        assertThatThrownBy(() -> service.submitDeliverable(
            "event", deliveryPackage.getId(), deliverable.getId()))
            .isInstanceOf(AccessDeniedException.class)
            .hasMessageContaining("assigned output owner");
    }

    /** Sends requested-change feedback to the output owner as an in-app notification. */
    @Test
    void notifiesDeliverableOwnerWhenChangesAreRequested() {
        UUID reviewerUserId = UUID.randomUUID();
        UUID ownerUserId = UUID.randomUUID();
        UUID packageMemberId = UUID.randomUUID();
        UUID teamMemberId = UUID.randomUUID();
        PackageDeliverable deliverable = new PackageDeliverable();
        deliverable.setId(UUID.randomUUID());
        deliverable.setDeliveryPackageId(deliveryPackage.getId());
        deliverable.setOwnerPackageMemberId(packageMemberId);
        deliverable.setName("Signed venue agreement");
        deliverable.setStatus(PackageDeliverableStatus.SUBMITTED);
        PackageTeamMember packageMember = new PackageTeamMember();
        packageMember.setId(packageMemberId);
        packageMember.setDeliveryPackageId(deliveryPackage.getId());
        packageMember.setTeamMemberId(teamMemberId);
        EventTeamMember owner = new EventTeamMember();
        owner.setId(teamMemberId);
        owner.setEventId(event.getId());
        owner.setUserId(ownerUserId);

        when(tenantContext.getUserId()).thenReturn(reviewerUserId);
        when(commercialPort.findDeliverableByIdAndPackageId(
            deliverable.getId(), deliveryPackage.getId()))
            .thenReturn(Optional.of(deliverable));
        when(commercialPort.saveDeliverable(any())).thenAnswer(invocation ->
            invocation.getArgument(0));
        when(commercialPort.findActivePackageTeamMember(
            deliveryPackage.getId(), packageMemberId))
            .thenReturn(Optional.of(packageMember));
        when(teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, event.getId()))
            .thenReturn(Optional.of(owner));

        service.requestDeliverableChanges(
            "event",
            deliveryPackage.getId(),
            deliverable.getId(),
            "Attach the countersigned agreement."
        );

        verify(collaborationService).notifyUser(
            eq(event),
            eq(ownerUserId),
            eq(reviewerUserId),
            eq("PACKAGE_DELIVERABLE_CHANGES_REQUESTED"),
            eq("Changes requested: Signed venue agreement"),
            eq("Attach the countersigned agreement."),
            eq("PACKAGE_DELIVERABLE"),
            eq(deliverable.getId())
        );
    }
}
