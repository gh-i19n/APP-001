package org.i19n.eventorch.modules.event.application.collaboration;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.ServiceCoordinationService;
import org.i19n.eventorch.modules.event.planning.application.port.ActivityEntryPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProposalPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceTaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.i19n.eventorch.modules.invitation.application.port.ProviderInvitationPort;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ServiceCoordinationServiceTest {

    @Mock
    private ServiceRequirementPort serviceRequirementPort;
    @Mock
    private CorporateEventPlanPort planPort;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private EventTeamMemberPort teamMemberPort;
    @Mock
    private ServiceTaskPort taskPort;
    @Mock
    private ActivityEntryPort activityEntryPort;
    @Mock
    private ProposalPort proposalPort;
    @Mock
    private ProviderAssignmentPort assignmentPort;
    @Mock
    private ProviderInvitationPort invitationPort;
    @Mock
    private ProviderCatalogPort providerCatalogPort;
    @Mock
    private EventCollaborationService collaborationService;

    @InjectMocks
    private ServiceCoordinationService service;

    private final UUID organizationId = UUID.randomUUID();
    private final UUID eventId = UUID.randomUUID();
    private final UUID planId = UUID.randomUUID();
    private final UUID serviceId = UUID.randomUUID();
    private final UUID taskId = UUID.randomUUID();
    private final UUID actorId = UUID.randomUUID();

    @BeforeEach
    void setUpContext() {
        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);

        ServiceRequirement requirement = new ServiceRequirement();
        requirement.setId(serviceId);
        requirement.setPlanId(planId);
        requirement.setServiceName("Venue");

        when(serviceRequirementPort.findServiceRequirementById(serviceId))
            .thenReturn(Optional.of(requirement));
        when(planPort.findCorporateEventPlanById(planId)).thenReturn(Optional.of(plan));
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        lenient().when(proposalPort.findByServiceRequirementIdOrderByCreatedAtDesc(serviceId))
            .thenReturn(List.of());
        lenient().when(assignmentPort.findByServiceRequirementIdOrderByAssignedAtDesc(serviceId))
            .thenReturn(List.of());
        lenient().when(invitationPort.findByServiceRequirementIdOrderBySentAtDesc(serviceId))
            .thenReturn(List.of());
        lenient().when(activityEntryPort.findTop100ByOrganizationIdAndEventIdOrderByCreatedAtDesc(
            organizationId,
            eventId
        )).thenReturn(List.of());
    }

    @Test
    void reassignsTaskToEventTeamUserAndClearsDueDate() {
        UUID assigneeId = UUID.randomUUID();
        EventTeamMember member = new EventTeamMember();
        member.setEventId(eventId);
        member.setUserId(assigneeId);

        ServiceTask task = task();
        task.setDueDate(LocalDate.now().plusDays(2));

        when(taskPort.findServiceTaskById(taskId)).thenReturn(Optional.of(task));
        when(teamMemberPort.findTeamMemberByUserIdAndEventId(assigneeId, eventId))
            .thenReturn(Optional.of(member));
        when(taskPort.saveServiceTask(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(taskPort.findTasksByServiceRequirementId(serviceId)).thenReturn(List.of(task));

        ServiceCoordinationService.Workspace workspace = service.updateTask(
            organizationId, eventId, serviceId, taskId, actorId,
            null, null, null, null, null, null, null,
            assigneeId, false, null, true
        );

        assertThat(task.getAssignedTo()).isEqualTo(assigneeId);
        assertThat(task.getDueDate()).isNull();
        assertThat(workspace.tasks()).containsExactly(task);
        verify(collaborationService).synchronizeWorkItem(any());
    }

    @Test
    void rejectsAssigneeWhoIsNotOnEventTeam() {
        UUID assigneeId = UUID.randomUUID();
        ServiceTask task = task();

        when(taskPort.findServiceTaskById(taskId)).thenReturn(Optional.of(task));
        when(teamMemberPort.findTeamMemberByUserIdAndEventId(assigneeId, eventId))
            .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updateTask(
            organizationId, eventId, serviceId, taskId, actorId,
            null, null, null, null, null, null, null,
            assigneeId, false, null, false
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessage("Task assignee must be a member of the event team.");
    }

    @Test
    void requiresReasonWhenTaskIsBlocked() {
        ServiceTask task = task();
        when(taskPort.findServiceTaskById(taskId)).thenReturn(Optional.of(task));

        assertThatThrownBy(() -> service.updateTask(
            organizationId, eventId, serviceId, taskId, actorId,
            null, null, null, "BLOCKED", null, true, null,
            null, false, null, false
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessage("Blocked tasks require a blocked reason.");
    }

    @Test
    void includesOnlyVendorRelatedActivityInWorkspace() {
        Proposal proposal = new Proposal();
        UUID proposalId = UUID.randomUUID();
        proposal.setId(proposalId);
        proposal.setProviderId(UUID.randomUUID());

        ProviderAssignment assignment = new ProviderAssignment();
        UUID assignmentId = UUID.randomUUID();
        assignment.setId(assignmentId);
        assignment.setProviderId(UUID.randomUUID());

        ProviderInvitation invitation = new ProviderInvitation();
        UUID invitationId = UUID.randomUUID();
        invitation.setId(invitationId);
        invitation.setProviderId(UUID.randomUUID());

        ActivityEntry proposalActivity = activity(
            "PROPOSAL_SUBMITTED",
            EventCollaborationService.PROPOSAL,
            proposalId
        );
        ActivityEntry invitationActivity = activity(
            "PROVIDER_INVITATION_ACCEPTED",
            EventCollaborationService.PROVIDER_INVITATION,
            invitationId
        );
        ActivityEntry unrelatedActivity = activity(
            "COMMENT_ADDED",
            EventCollaborationService.SERVICE_REQUIREMENT,
            serviceId
        );

        when(proposalPort.findByServiceRequirementIdOrderByCreatedAtDesc(serviceId))
            .thenReturn(List.of(proposal));
        when(assignmentPort.findByServiceRequirementIdOrderByAssignedAtDesc(serviceId))
            .thenReturn(List.of(assignment));
        when(invitationPort.findByServiceRequirementIdOrderBySentAtDesc(serviceId))
            .thenReturn(List.of(invitation));
        when(activityEntryPort.findTop100ByOrganizationIdAndEventIdOrderByCreatedAtDesc(
            organizationId,
            eventId
        )).thenReturn(List.of(proposalActivity, invitationActivity, unrelatedActivity));

        ServiceCoordinationService.Workspace workspace = service.getWorkspace(
            organizationId,
            eventId,
            serviceId
        );

        assertThat(workspace.vendorActivity())
            .containsExactly(proposalActivity, invitationActivity);
    }

    private ServiceTask task() {
        ServiceTask task = new ServiceTask();
        task.setId(taskId);
        task.setServiceRequirementId(serviceId);
        task.setTitle("Confirm venue access");
        return task;
    }

    private ActivityEntry activity(String type, String entityType, UUID entityId) {
        ActivityEntry entry = new ActivityEntry();
        entry.setActivityType(type);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        return entry;
    }
}
