package org.i19n.eventorch.modules.invitation.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.infrastructure.WorkspaceInvitationRepository;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkspaceInvitationServiceTest {

    @Mock private WorkspaceInvitationRepository invitationRepository;
    @Mock private EventRepository eventRepository;
    @Mock private EventTeamMemberRepository teamMemberRepository;
    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuthenticationTokenService authTokenService;
    @Mock private WorkspaceInvitationEmailService emailService;
    @Mock private MembershipService membershipService;
    @Mock private EventCollaborationService collaborationService;

    private final ApplicationTime applicationTime = ApplicationTime.systemUtc();

    private WorkspaceInvitationService newService() {
        return new WorkspaceInvitationService(
            applicationTime, invitationRepository, eventRepository, teamMemberRepository, null, null, userRepository,
            passwordEncoder, authTokenService, emailService, membershipService,
            collaborationService);
    }

    private Event event(UUID eventId, UUID orgId) {
        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        return event;
    }

    private User existingUser(UUID id) {
        User user = new User();
        user.setId(id);
        user.setEmail("nvidia.admin@example.com");
        user.setFirstName("Nadia");
        user.setLastName("Admin");
        return user;
    }

    /*
     * Since d79622ec people join the organization through Collaborators first;
     * an event invitation only assigns someone who is already an active member.
     */

    @Test
    void invitingUserWhoIsNotAnActiveMemberIsRefusedAndNotAutoAdded() {
        WorkspaceInvitationService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event(eventId, orgId)));
        when(userRepository.findByEmail("nvidia.admin@example.com"))
            .thenReturn(Optional.of(existingUser(userId)));
        // The account belongs to another organization: no active membership here.
        when(membershipService.requireActive(userId, orgId))
            .thenThrow(new BadCredentialsException("No active membership in this organization."));

        assertThatThrownBy(() -> service.send(
            eventId, UUID.randomUUID(), "nvidia.admin@example.com", null, EventRole.COLLABORATOR))
            .isInstanceOf(BadCredentialsException.class);

        // Never auto-joined to the organization, never put on the event team, never told.
        verify(membershipService, never()).ensureMember(any(), any());
        verify(teamMemberRepository, never()).save(any(EventTeamMember.class));
        verify(collaborationService, never()).notifyUser(any(), any(), any(), any(), any(), any(), any(), any());
        verify(emailService, never()).sendAddedToEventEmail(any(), any(), any(), any());
        verify(emailService, never()).sendInviteEmail(any(), any(), any());
    }

    @Test
    void invitingUnknownEmailIsRefusedAndSendsNoInvitation() {
        WorkspaceInvitationService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event(eventId, orgId)));
        when(userRepository.findByEmail("new@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.send(
            eventId, UUID.randomUUID(), "new@example.com", "New Person", EventRole.COLLABORATOR))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Add this person to the organization from Collaborators");

        verify(invitationRepository, never()).save(any());
        verify(emailService, never()).sendInviteEmail(any(), any(), any());
        verify(membershipService, never()).ensureMember(any(), any());
        verify(teamMemberRepository, never()).save(any(EventTeamMember.class));
    }
}
