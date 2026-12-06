package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberEmailPort;
import org.i19n.eventorch.shared.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventTeamMemberServiceTest {

    @Mock
    private EventTeamMemberRepository teamMemberRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private TenantContext tenantContext;
    @Mock
    private MembershipService membershipService;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private EventTeamMemberEmailPort emailService;

    private EventTeamMemberService service;

    private final UUID organizationId = UUID.randomUUID();
    private final UUID eventId = UUID.randomUUID();
    private final UUID actorId = UUID.randomUUID();
    private final UUID addedUserId = UUID.randomUUID();
    private Event event;

    @BeforeEach
    void setUp() {
        service = new EventTeamMemberService(
            teamMemberRepository,
            eventRepository,
            tenantContext,
            membershipService,
            collaborationService,
            emailService
        );
        event = new Event();
        event.setId(eventId);
        event.setOrganizationId(organizationId);
        event.setName("Access Bank SME Growth Forum");
        when(tenantContext.getOrganizationId()).thenReturn(organizationId);
        // Team changes load the event under a row lock (so concurrent removals
        // cannot leave it without a Lead Planner), then check the tenant.
        when(eventRepository.findByIdForUpdate(eventId))
            .thenReturn(Optional.of(event));
        lenient().when(teamMemberRepository.save(any(EventTeamMember.class)))
            .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void addingOrganizationPlannerLinksUserAccountAndNotifiesThem() {
        when(tenantContext.getUserId()).thenReturn(actorId);
        when(membershipService.isMember(addedUserId, organizationId)).thenReturn(true);
        when(teamMemberRepository.findByUserIdAndEventId(addedUserId, eventId))
            .thenReturn(Optional.empty());
        when(teamMemberRepository.findFirstByEventIdAndEmailIgnoreCaseAndUserIdIsNull(
            eventId, "planner@example.com"))
            .thenReturn(Optional.empty());

        EventTeamMember saved = service.add(
            eventId,
            "John Snow",
            "planner@example.com",
            null,
            OrgType.INTERNAL,
            TeamMemberLayer.PLANNING,
            addedUserId,
            EventRole.COLLABORATOR
        );

        assertThat(saved.getUserId()).isEqualTo(addedUserId);
        assertThat(saved.getEventId()).isEqualTo(eventId);
        assertThat(saved.getEventRole()).isEqualTo(EventRole.COLLABORATOR);

        ArgumentCaptor<EventTeamMember> captor = ArgumentCaptor.forClass(EventTeamMember.class);
        verify(teamMemberRepository).save(captor.capture());
        assertThat(captor.getValue().getUserId()).isEqualTo(addedUserId);

        verify(collaborationService).trackActivity(
            eq(organizationId),
            eq(eventId),
            eq("TEAM_MEMBER_ADDED"),
            eq("EVENT_TEAM_MEMBER"),
            eq(saved.getId()),
            eq(actorId),
            eq("John Snow added to the event team"),
            eq(null)
        );
        verify(collaborationService).notifyUser(
            eq(event),
            eq(addedUserId),
            eq(actorId),
            eq("EVENT_TEAM_MEMBER_ADDED"),
            eq("You've been added to an event"),
            eq("Access Bank SME Growth Forum"),
            eq("EVENT_TEAM_MEMBER"),
            eq(saved.getId())
        );
        verify(emailService).sendAddedToEventEmail(
            eq("planner@example.com"), eq(event), eq("COLLABORATOR"), eq(actorId));
    }

    @Test
    void addingOrganizationPlannerRepairsExistingEmailOnlyRosterRow() {
        when(tenantContext.getUserId()).thenReturn(actorId);
        when(membershipService.isMember(addedUserId, organizationId)).thenReturn(true);
        when(teamMemberRepository.findByUserIdAndEventId(addedUserId, eventId))
            .thenReturn(Optional.empty());
        EventTeamMember existing = new EventTeamMember();
        existing.setId(UUID.randomUUID());
        existing.setEventId(eventId);
        existing.setName("John Snow");
        existing.setEmail("planner@example.com");
        when(teamMemberRepository.findFirstByEventIdAndEmailIgnoreCaseAndUserIdIsNull(
            eventId, "planner@example.com"))
            .thenReturn(Optional.of(existing));

        EventTeamMember saved = service.add(
            eventId,
            "John Snow",
            "planner@example.com",
            null,
            OrgType.INTERNAL,
            TeamMemberLayer.PLANNING,
            addedUserId,
            EventRole.COLLABORATOR
        );

        assertThat(saved.getId()).isEqualTo(existing.getId());
        assertThat(saved.getUserId()).isEqualTo(addedUserId);
        verify(collaborationService).trackActivity(
            eq(organizationId),
            eq(eventId),
            eq("TEAM_MEMBER_LINKED"),
            eq("EVENT_TEAM_MEMBER"),
            eq(existing.getId()),
            eq(actorId),
            eq("John Snow linked to their planner account"),
            eq(null)
        );
        verify(collaborationService).notifyUser(
            eq(event),
            eq(addedUserId),
            eq(actorId),
            eq("EVENT_TEAM_MEMBER_ADDED"),
            eq("You've been added to an event"),
            eq("Access Bank SME Growth Forum"),
            eq("EVENT_TEAM_MEMBER"),
            eq(existing.getId())
        );
        verify(emailService).sendAddedToEventEmail(
            eq("planner@example.com"), eq(event), eq("COLLABORATOR"), eq(actorId));
    }

    @Test
    void removingPlannerRevokesAssignmentAndNotifiesThem() {
        when(tenantContext.getUserId()).thenReturn(actorId);
        EventTeamMember member = new EventTeamMember();
        member.setId(UUID.randomUUID());
        member.setEventId(eventId);
        member.setUserId(addedUserId);
        member.setName("John Snow");
        member.setEmail("planner@example.com");
        when(teamMemberRepository.findByIdAndEventId(member.getId(), eventId))
            .thenReturn(Optional.of(member));

        service.remove(eventId, member.getId());

        verify(teamMemberRepository).deleteByIdAndEventId(member.getId(), eventId);
        verify(collaborationService).trackActivity(
            eq(organizationId), eq(eventId), eq("TEAM_MEMBER_REMOVED"),
            eq("EVENT_TEAM_MEMBER"), eq(member.getId()), eq(actorId),
            eq("John Snow removed from the event team"), eq(null));
        verify(collaborationService).notifyUser(
            eq(event), eq(addedUserId), eq(actorId), eq("EVENT_TEAM_MEMBER_REMOVED"),
            eq("You were removed from an event"), eq("Access Bank SME Growth Forum"),
            eq("EVENT_TEAM_MEMBER"), eq(member.getId()));
        verify(emailService).sendRemovedFromEventEmail(
            eq("planner@example.com"), eq(event), eq(actorId));
    }

    @Test
    void addingUserOutsideOrganizationIsRejected() {
        when(membershipService.isMember(addedUserId, organizationId)).thenReturn(false);

        assertThatThrownBy(() -> service.add(
            eventId,
            "John Snow",
            "planner@example.com",
            null,
            OrgType.INTERNAL,
            TeamMemberLayer.PLANNING,
            addedUserId,
            EventRole.COLLABORATOR
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("not an active member");

        verify(teamMemberRepository, never()).save(any(EventTeamMember.class));
        verify(collaborationService, never()).notifyUser(any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void addingRosterEntryWithoutLinkedAccountIsRejected() {
        assertThatThrownBy(() -> service.add(
            eventId,
            "John Snow",
            "planner@example.com",
            null,
            OrgType.INTERNAL,
            TeamMemberLayer.PLANNING,
            null,
            EventRole.COLLABORATOR
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("organization member account");

        verify(teamMemberRepository, never()).save(any(EventTeamMember.class));
        verify(collaborationService, never()).notifyUser(any(), any(), any(), any(), any(), any(), any(), any());
    }
}
