package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class EventPermissionsWorkItemTest {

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
    private final WorkItemPort workItemPort = mock(WorkItemPort.class);
    private final ConceptInternalReviewRepository conceptInternalReviewRepository =
        mock(ConceptInternalReviewRepository.class);
    private final CoordinationCommercialPort coordinationCommercialPort =
        mock(CoordinationCommercialPort.class);

    private final EventPermissions permissions = new EventPermissions(
        tenantContext, membershipService, teamMemberRepository, planRepository,
        eventRepository, planningIssuePort, serviceRequirementPort, workItemPort,
        conceptInternalReviewRepository, coordinationCommercialPort,
        mock(ProcurementPort.class), mock(AuthorizationAuditService.class)
    );

    private final UUID userId = UUID.randomUUID();
    private final UUID organizationId = UUID.randomUUID();
    private final UUID eventId = UUID.randomUUID();
    private final UUID workItemId = UUID.randomUUID();
    private final UUID reviewId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(tenantContext.getUserId()).thenReturn(userId);
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        // Active org member, but not an admin — so authorization falls through to
        // the event team role.
        when(membershipService.isMember(any(), any())).thenReturn(true);
        when(membershipService.hasClaim(any(), any(), any())).thenReturn(false);
    }

    @Test
    void collaboratorAssigneeMayUpdateTheirOwnWorkItem() {
        onTeamAs(EventRole.COLLABORATOR);
        when(workItemPort.findByIdAndOrganizationId(workItemId, organizationId))
            .thenReturn(Optional.of(workItemAssignedTo(userId)));

        assertThat(permissions.canUpdateWorkItem(eventId.toString(), workItemId))
            .isTrue();
    }

    @Test
    void collaboratorMayNotUpdateSomeoneElsesWorkItem() {
        onTeamAs(EventRole.COLLABORATOR);
        when(workItemPort.findByIdAndOrganizationId(workItemId, organizationId))
            .thenReturn(Optional.of(workItemAssignedTo(UUID.randomUUID())));

        assertThat(permissions.canUpdateWorkItem(eventId.toString(), workItemId))
            .isFalse();
    }

    @Test
    void planEditorMayUpdateAnyWorkItemWithoutBeingAssignee() {
        onTeamAs(EventRole.DELIVERY_LEAD);

        assertThat(permissions.canUpdateWorkItem(eventId.toString(), workItemId))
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

    private void onTeamAs(EventRole role) {
        EventTeamMember membership = new EventTeamMember();
        membership.setEventRole(role);
        when(teamMemberRepository.findByUserIdAndEventId(userId, eventId))
            .thenReturn(Optional.of(membership));
    }

    private WorkItem workItemAssignedTo(UUID assignee) {
        WorkItem item = new WorkItem();
        item.setAssignedTo(assignee);
        return item;
    }

    private ConceptInternalReview reviewAssignedTo(UUID reviewerId) {
        ConceptInternalReview review = new ConceptInternalReview();
        review.setEventId(eventId);
        review.setReviewerId(reviewerId);
        return review;
    }
}
