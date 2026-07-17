package org.i19n.eventorch.modules.invitation.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.infrastructure.WorkspaceInvitationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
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

    private WorkspaceInvitationService newService() {
        return new WorkspaceInvitationService(
            invitationRepository, eventRepository, teamMemberRepository, userRepository,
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

    @Test
    void invitingExistingUserFromAnotherOrgAddsThemAsMemberNeverAdmin() {
        WorkspaceInvitationService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event(eventId, orgId)));
        when(userRepository.findByEmail("nvidia.admin@example.com"))
            .thenReturn(Optional.of(existingUser(userId)));
        when(membershipService.ensureMember(userId, orgId))
            .thenReturn(new OrganizationMembership());
        when(teamMemberRepository.findByUserIdAndEventId(userId, eventId)).thenReturn(Optional.empty());

        WorkspaceInvitationService.InvitationOutcome outcome = service.send(
            eventId, UUID.randomUUID(), "nvidia.admin@example.com", null, EventRole.COLLABORATOR);

        assertThat(outcome.outcome())
            .isEqualTo(WorkspaceInvitationService.InvitationOutcome.Outcome.DIRECTLY_ADDED);
        assertThat(outcome.invitation()).isNull();
        // ensureMember only ever creates ORG_MEMBER — never elevates.
        verify(membershipService).ensureMember(userId, orgId);
        verify(teamMemberRepository).save(any(EventTeamMember.class));
        // No registration email for an existing account...
        verify(emailService, never()).sendInviteEmail(any(), any(), any());
        // ...but they DO get an in-app notification and an "added to event" email.
        verify(collaborationService).notifyUser(
            any(), eq(userId), any(), any(), any(), any(), any(), any());
        verify(emailService).sendAddedToEventEmail(any(), any(), any(), any());
    }

    @Test
    void invitingUnknownEmailSendsInvitation() {
        WorkspaceInvitationService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event(eventId, orgId)));
        when(userRepository.findByEmail("new@example.com")).thenReturn(Optional.empty());
        when(invitationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        WorkspaceInvitationService.InvitationOutcome outcome = service.send(
            eventId, UUID.randomUUID(), "new@example.com", "New Person", EventRole.COLLABORATOR);

        assertThat(outcome.outcome())
            .isEqualTo(WorkspaceInvitationService.InvitationOutcome.Outcome.INVITE_SENT);
        assertThat(outcome.invitation()).isNotNull();
        verify(emailService).sendInviteEmail(any(), any(), any());
        verify(membershipService, never()).ensureMember(any(), any());
    }
}
