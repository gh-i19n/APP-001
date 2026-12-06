package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ConceptInternalReviewRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class EventPermissionsTaskTest {

    private final TenantContext tenantContext = mock(TenantContext.class);
    private final MembershipService membershipService = mock(MembershipService.class);
    private final EventTeamMemberRepository teamMemberRepository =
        mock(EventTeamMemberRepository.class);
    private final CorporateEventPlanRepository planRepository =
        mock(CorporateEventPlanRepository.class);
    private final EventRepository eventRepository = mock(EventRepository.class);
    private final PlanningIssuePort planningIssuePort = mock(PlanningIssuePort.class);
    private final ServiceRequirementPort serviceRequirementPort =
        mock(ServiceRequirementPort.class);
    private final TaskPort taskPort = mock(TaskPort.class);
    private final ConceptInternalReviewRepository conceptInternalReviewRepository =
        mock(ConceptInternalReviewRepository.class);
    private final CoordinationCommercialPort coordinationCommercialPort =
        mock(CoordinationCommercialPort.class);
    // No custom event roles are assigned here (the mock grants nothing), so
    // each decision below comes from the base event role or the assignment.
    private final EventCustomRoleService customRoleService = mock(EventCustomRoleService.class);

    private final EventPermissions permissions = new EventPermissions(
        tenantContext, membershipService, teamMemberRepository, planRepository,
        eventRepository, planningIssuePort, serviceRequirementPort, taskPort,
        conceptInternalReviewRepository, coordinationCommercialPort,
        mock(ProcurementPort.class), mock(AuthorizationAuditService.class), customRoleService
    );

    private final UUID userId = UUID.randomUUID();
    private final UUID organizationId = UUID.randomUUID();
    private final UUID eventId = UUID.randomUUID();
    private final UUID taskId = UUID.randomUUID();
    private final UUID reviewId = UUID.randomUUID();
    private final UUID packageId = UUID.randomUUID();
    private final UUID deliverableId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(tenantContext.getUserId()).thenReturn(userId);
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        // Active org member, but not an admin — so authorization falls through to
        // the event team role.
        when(membershipService.isMember(any(), any())).thenReturn(true);
        when(membershipService.hasClaim(any(), any(), any())).thenReturn(false);
        // Every event check is bound to the caller's tenant: the event must
        // belong to the organization in the token.
        when(eventRepository.existsByIdAndOrganizationId(eventId, organizationId)).thenReturn(true);
    }

    @Test
    void collaboratorAssigneeMayUpdateTheirOwnTask() {
        onTeamAs(EventRole.COLLABORATOR);
        when(taskPort.findByIdAndOrganizationId(taskId, organizationId))
            .thenReturn(Optional.of(taskAssignedTo(userId)));

        assertThat(permissions.canUpdateTask(eventId.toString(), taskId))
            .isTrue();
    }

    @Test
    void collaboratorMayNotUpdateSomeoneElsesTask() {
        onTeamAs(EventRole.COLLABORATOR);
        when(taskPort.findByIdAndOrganizationId(taskId, organizationId))
            .thenReturn(Optional.of(taskAssignedTo(UUID.randomUUID())));

        assertThat(permissions.canUpdateTask(eventId.toString(), taskId))
            .isFalse();
    }

    @Test
    void planEditorMayUpdateAnyTaskWithoutBeingAssignee() {
        onTeamAs(EventRole.DELIVERY_LEAD);
        // The task must exist in this event before any role is considered.
        when(taskPort.findByIdAndOrganizationId(taskId, organizationId))
            .thenReturn(Optional.of(taskAssignedTo(UUID.randomUUID())));

        assertThat(permissions.canUpdateTask(eventId.toString(), taskId))
            .isTrue();
    }

    @Test
    void assignedCollaboratorMayDecideTheConceptReview() {
        onTeamAs(EventRole.COLLABORATOR);
        when(conceptInternalReviewRepository.findById(reviewId))
            .thenReturn(Optional.of(reviewAssignedTo(userId)));

        assertThat(permissions.canDecideConceptReview(reviewId)).isTrue();
    }

    @Test
    void planEditorMayNotDecideAReviewAssignedToSomeoneElse() {
        onTeamAs(EventRole.LEAD_PLANNER);
        when(conceptInternalReviewRepository.findById(reviewId))
            .thenReturn(Optional.of(reviewAssignedTo(UUID.randomUUID())));

        assertThat(permissions.canDecideConceptReview(reviewId)).isFalse();
    }

    @Test
    void assignedReviewerWithRevokedOrganizationMembershipMayNotDecide() {
        when(membershipService.isMember(userId, organizationId)).thenReturn(false);
        when(conceptInternalReviewRepository.findById(reviewId))
            .thenReturn(Optional.of(reviewAssignedTo(userId)));

        assertThat(permissions.canDecideConceptReview(reviewId)).isFalse();
    }

    @Test
    void leadPlannerMayNotSubmitAnotherMembersDeliverable() {
        onTeamAs(EventRole.LEAD_PLANNER);
        stubDeliverableOwner(UUID.randomUUID());

        assertThat(permissions.ownsDeliverable(
            eventId.toString(), packageId, deliverableId))
            .isFalse();
    }

    @Test
    void assignedPackageMemberMaySubmitTheirDeliverable() {
        onTeamAs(EventRole.COLLABORATOR);
        stubDeliverableOwner(userId);

        assertThat(permissions.ownsDeliverable(
            eventId.toString(), packageId, deliverableId))
            .isTrue();
    }

    @Test
    void serviceCoordinatorMaySourceOnlyTheirAssignedService() {
        onTeamAs(EventRole.COLLABORATOR);
        UUID packageMemberId = UUID.randomUUID();
        UUID teamMemberId = UUID.randomUUID();
        PackageTeamMember packageMember = new PackageTeamMember();
        packageMember.setId(packageMemberId);
        packageMember.setTeamMemberId(teamMemberId);
        packageMember.setRole(org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole.RESPONSIBLE);
        EventTeamMember eventMember = new EventTeamMember();
        eventMember.setId(teamMemberId);
        eventMember.setUserId(userId);
        ServiceEngagement engagement = new ServiceEngagement();
        engagement.setCoordinatorPackageMemberId(packageMemberId);
        DeliveryPackage deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(packageId);
        deliveryPackage.setEventId(eventId);
        when(coordinationCommercialPort.findPackageByIdAndEventId(packageId, eventId))
            .thenReturn(Optional.of(deliveryPackage));
        when(coordinationCommercialPort.findEngagementByIdAndPackageId(deliverableId, packageId))
            .thenReturn(Optional.of(engagement));
        when(coordinationCommercialPort.findActivePackageTeam(packageId))
            .thenReturn(List.of(packageMember));
        when(teamMemberRepository.findById(teamMemberId)).thenReturn(Optional.of(eventMember));

        assertThat(permissions.canSourceService(eventId.toString(), packageId, deliverableId))
            .isTrue();

        engagement.setCoordinatorPackageMemberId(UUID.randomUUID());

        assertThat(permissions.canSourceService(eventId.toString(), packageId, deliverableId))
            .isFalse();
    }

    private void onTeamAs(EventRole role) {
        EventTeamMember membership = new EventTeamMember();
        membership.setEventRole(role);
        when(teamMemberRepository.findByUserIdAndEventId(userId, eventId))
            .thenReturn(Optional.of(membership));
    }

    private Task taskAssignedTo(UUID assignee) {
        Task item = new Task();
        item.setEventId(eventId);
        item.setAssignedTo(assignee);
        return item;
    }

    private ConceptInternalReview reviewAssignedTo(UUID reviewerId) {
        ConceptInternalReview review = new ConceptInternalReview();
        review.setEventId(eventId);
        review.setReviewerId(reviewerId);
        return review;
    }

    private void stubDeliverableOwner(UUID ownerUserId) {
        UUID packageMemberId = UUID.randomUUID();
        UUID teamMemberId = UUID.randomUUID();
        DeliveryPackage deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(packageId);
        deliveryPackage.setEventId(eventId);
        PackageDeliverable deliverable = new PackageDeliverable();
        deliverable.setId(deliverableId);
        deliverable.setDeliveryPackageId(packageId);
        deliverable.setOwnerPackageMemberId(packageMemberId);
        PackageTeamMember packageMember = new PackageTeamMember();
        packageMember.setId(packageMemberId);
        packageMember.setDeliveryPackageId(packageId);
        packageMember.setTeamMemberId(teamMemberId);
        EventTeamMember owner = new EventTeamMember();
        owner.setId(teamMemberId);
        owner.setEventId(eventId);
        owner.setUserId(ownerUserId);

        when(coordinationCommercialPort.findPackageByIdAndEventId(packageId, eventId))
            .thenReturn(Optional.of(deliveryPackage));
        when(coordinationCommercialPort.findDeliverableByIdAndPackageId(
            deliverableId, packageId))
            .thenReturn(Optional.of(deliverable));
        when(coordinationCommercialPort.findActivePackageTeamMember(
            packageId, packageMemberId))
            .thenReturn(Optional.of(packageMember));
        when(teamMemberRepository.findById(teamMemberId)).thenReturn(Optional.of(owner));
    }
}
