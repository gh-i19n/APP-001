package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRoleAssignment;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventCustomRoleAssignmentRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventCustomRoleRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.invitation.infrastructure.WorkspaceInvitationRepository;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceInvitationService {

    private final ApplicationTime applicationTime;

    private final WorkspaceInvitationRepository invitationRepository;
    private final EventRepository eventRepository;
    private final EventTeamMemberRepository teamMemberRepository;
    private final EventCustomRoleAssignmentRepository roleAssignmentRepository;
    private final EventCustomRoleRepository customRoleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationTokenService authTokenService;
    private final WorkspaceInvitationEmailService emailService;
    private final MembershipService membershipService;
    private final EventCollaborationService collaborationService;

    /**
     * Existing organization members can still be assigned to an event through
     * this legacy endpoint. Organization membership must be established by an
     * organization administrator before an event assignment is made.
     */
    public record InvitationOutcome(Outcome outcome, WorkspaceInvitation invitation) {
        public enum Outcome { DIRECTLY_ADDED, INVITE_SENT }
    }

    @Transactional
    public InvitationOutcome send(
        UUID eventId,
        UUID invitedByUserId,
        String email,
        String displayName,
        EventRole eventRole
    ) {
        Event event = eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));

        String normalizedEmail = email.toLowerCase().trim();
        EventRole role = eventRole != null ? eventRole : EventRole.COLLABORATOR;
        if (role == EventRole.DELIVERY_LEAD) {
            throw new IllegalArgumentException("Delivery Lead is retired. Assign a custom event role after adding the member.");
        }

        Optional<User> existingUser = userRepository.findByEmail(normalizedEmail);
        if (existingUser.isEmpty()) {
            throw new IllegalArgumentException(
                "Add this person to the organization from Collaborators before assigning them to an event.");
        }
        User user = existingUser.get();
        membershipService.requireActive(user.getId(), event.getOrganizationId());
        upsertTeamMember(eventId, user, role);
        collaborationService.notifyUser(
            event, user.getId(), invitedByUserId,
            "EVENT_TEAM_MEMBER_ADDED",
            "You were added to an event",
            event.getName(),
            "EVENT_TEAM_MEMBER", user.getId());
        emailService.sendAddedToEventEmail(user.getEmail(), event, role.name(), invitedByUserId);
        return new InvitationOutcome(InvitationOutcome.Outcome.DIRECTLY_ADDED, null);
    }

    private EventTeamMember upsertTeamMember(UUID eventId, User user, EventRole role) {
        EventTeamMember member = teamMemberRepository.findByUserIdAndEventId(user.getId(), eventId)
            .orElseGet(EventTeamMember::new);
        if (member.getId() == null) {
            member.setId(UUID.randomUUID());
            member.setEventId(eventId);
            member.setUserId(user.getId());
            member.setName(user.getFirstName() + " " + user.getLastName());
            member.setEmail(user.getEmail());
            member.setOrgType(OrgType.INTERNAL);
            member.setLayer(defaultLayer(role));
        }
        member.setEventRole(role);
        return teamMemberRepository.save(member);
    }

    @Transactional(readOnly = true)
    public WorkspaceInvitation getByToken(String token) {
        WorkspaceInvitation invitation = invitationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Invitation not found"));
        if (!"PENDING".equals(invitation.getStatus()) || invitation.getExpiresAt().isBefore(applicationTime.now())) {
            throw new IllegalStateException("Invitation is no longer valid");
        }
        return invitation;
    }

    @Transactional
    public AuthenticationResult accept(
        String token,
        String password,
        String firstName,
        String lastName
    ) {
        WorkspaceInvitation invitation = invitationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Invitation not found"));

        if (!"PENDING".equals(invitation.getStatus())) {
            throw new IllegalStateException("Invitation already used");
        }
        if (invitation.getExpiresAt().isBefore(applicationTime.now())) {
            throw new IllegalStateException("Invitation has expired");
        }

        Event event = eventRepository.findById(invitation.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found"));

        User user = userRepository.findByEmail(invitation.getEmail())
            .map(existing -> {
                if (!passwordEncoder.matches(password, existing.getPasswordHash())) {
                    throw new BadCredentialsException("Invalid password");
                }
                return existing;
            })
            .orElseThrow(() -> new IllegalStateException(
                "This event invitation is no longer valid. Ask an organization admin to invite this person first."));

        OrganizationMembership membership = membershipService.requireActive(
            user.getId(), event.getOrganizationId());

        EventRole role = EventRole.valueOf(invitation.getEventRole());
        EventTeamMember member = upsertTeamMember(invitation.getEventId(), user, role);
        if (invitation.getCustomRoleId() != null
            && customRoleRepository.findByIdAndEventIdAndActiveTrue(
                invitation.getCustomRoleId(), invitation.getEventId()).isPresent()
            && roleAssignmentRepository.findByEventIdAndTeamMemberId(
                invitation.getEventId(), member.getId()).stream()
                .noneMatch(existing -> existing.getRoleId().equals(invitation.getCustomRoleId())
                    && existing.getResourceId() == null)) {
            EventCustomRoleAssignment assignment = new EventCustomRoleAssignment();
            assignment.setEventId(invitation.getEventId());
            assignment.setRoleId(invitation.getCustomRoleId());
            assignment.setTeamMemberId(member.getId());
            roleAssignmentRepository.save(assignment);
        }

        invitation.setStatus("ACCEPTED");
        invitationRepository.save(invitation);

        return authTokenService.issueTokens(user, membership);
    }

    @Transactional(readOnly = true)
    public List<WorkspaceInvitation> listByEvent(UUID eventId) {
        return invitationRepository.findByEventIdAndStatusOrderByCreatedAtDesc(eventId, "PENDING");
    }

    @Transactional
    public void revoke(UUID eventId, UUID invitationId) {
        WorkspaceInvitation invitation = invitationRepository.findById(invitationId)
            .orElseThrow(() -> new IllegalArgumentException("Invitation not found"));
        if (!invitation.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Invitation does not belong to this event");
        }
        if (!"PENDING".equals(invitation.getStatus())) {
            throw new IllegalStateException("Invitation cannot be revoked");
        }
        invitation.setStatus("REVOKED");
        invitationRepository.save(invitation);
    }

    @Transactional(readOnly = true)
    public String resolveEventName(UUID eventId) {
        return eventRepository.findById(eventId)
            .map(e -> e.getName())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
    }

    @Transactional(readOnly = true)
    public String resolveUserName(UUID userId) {
        if (userId == null) return "Your team";
        return userRepository.findById(userId)
            .map(u -> u.getFirstName() + " " + u.getLastName())
            .orElse("Your team");
    }

    private static TeamMemberLayer defaultLayer(EventRole role) {
        return switch (role) {
            case LEAD_PLANNER, DELIVERY_LEAD -> TeamMemberLayer.PLANNING;
            case COLLABORATOR, REVIEWER, OBSERVER -> TeamMemberLayer.PLANNING;
        };
    }
}
