package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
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

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceInvitationService {

    private final WorkspaceInvitationRepository invitationRepository;
    private final EventRepository eventRepository;
    private final EventTeamMemberRepository teamMemberRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationTokenService authTokenService;
    private final WorkspaceInvitationEmailService emailService;
    private final MembershipService membershipService;
    private final EventCollaborationService collaborationService;

    /**
     * How an invite request was fulfilled: an existing account is added to the
     * event team directly (creating an ORG_MEMBER membership in the event's
     * org when they come from another organization — cross-org invites never
     * elevate); an unknown email gets an emailed invitation.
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

        // Existing account — no email round-trip needed. Ensure they hold an
        // ORG_MEMBER membership in this event's org (created if they belong to
        // a different org; their standing elsewhere is never touched), then
        // upsert the event team row. Same-org admins are added too: they
        // already have access, but a team row makes them assignable.
        Optional<User> existingUser = userRepository.findByEmail(normalizedEmail);
        if (existingUser.isPresent()) {
            User user = existingUser.get();
            membershipService.ensureMember(user.getId(), event.getOrganizationId());
            upsertTeamMember(eventId, user, role);
            // Being added to an event is a real event in the system — tell them
            // in-app AND by email (they already have an account, so there is no
            // registration step to prompt them otherwise).
            collaborationService.notifyUser(
                event, user.getId(), invitedByUserId,
                "EVENT_TEAM_MEMBER_ADDED",
                "You were added to an event",
                event.getName(),
                "EVENT_TEAM_MEMBER", user.getId());
            emailService.sendAddedToEventEmail(
                user.getEmail(), event, role.name(), invitedByUserId);
            return new InvitationOutcome(InvitationOutcome.Outcome.DIRECTLY_ADDED, null);
        }

        WorkspaceInvitation invitation = new WorkspaceInvitation();
        invitation.setId(UUID.randomUUID());
        invitation.setEventId(eventId);
        invitation.setInvitedByUserId(invitedByUserId);
        invitation.setEmail(normalizedEmail);
        invitation.setDisplayName(displayName);
        invitation.setEventRole(role.name());
        invitation.setToken(UUID.randomUUID().toString().replace("-", ""));
        invitation.setStatus("PENDING");
        invitation.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        invitation = invitationRepository.save(invitation);

        emailService.sendInviteEmail(invitation, eventId, invitedByUserId);
        return new InvitationOutcome(InvitationOutcome.Outcome.INVITE_SENT, invitation);
    }

    private void upsertTeamMember(UUID eventId, User user, EventRole role) {
        teamMemberRepository.findByUserIdAndEventId(user.getId(), eventId)
            .ifPresentOrElse(
                m -> m.setEventRole(role),
                () -> {
                    EventTeamMember member = new EventTeamMember();
                    member.setId(UUID.randomUUID());
                    member.setEventId(eventId);
                    member.setUserId(user.getId());
                    member.setName(user.getFirstName() + " " + user.getLastName());
                    member.setEmail(user.getEmail());
                    member.setEventRole(role);
                    member.setOrgType(OrgType.INTERNAL);
                    member.setLayer(defaultLayer(role));
                    teamMemberRepository.save(member);
                }
            );
    }

    @Transactional(readOnly = true)
    public WorkspaceInvitation getByToken(String token) {
        WorkspaceInvitation invitation = invitationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Invitation not found"));
        if (!"PENDING".equals(invitation.getStatus()) || invitation.getExpiresAt().isBefore(Instant.now())) {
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
        if (invitation.getExpiresAt().isBefore(Instant.now())) {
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
            .orElseGet(() -> {
                String fn = firstName != null ? firstName.trim() : "Invited";
                String ln = lastName != null ? lastName.trim() : "User";
                // Identity is org-free; the org link is the membership below.
                User newUser = new User();
                newUser.setId(UUID.randomUUID());
                newUser.setEmail(invitation.getEmail());
                newUser.setPasswordHash(passwordEncoder.encode(password));
                newUser.setFirstName(fn);
                newUser.setLastName(ln);
                newUser.setOnboardingCompleted(true);
                return userRepository.save(newUser);
            });

        // ORG_MEMBER membership in the event's org (existing memberships in
        // other orgs — including admin ones — are never touched).
        OrganizationMembership membership =
            membershipService.ensureMember(user.getId(), event.getOrganizationId());

        EventRole role = EventRole.valueOf(invitation.getEventRole());
        upsertTeamMember(invitation.getEventId(), user, role);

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
            case LEAD_PLANNER, WORKSTREAM_LEAD -> TeamMemberLayer.PLANNING;
            case SERVICE_OWNER -> TeamMemberLayer.DELIVERY;
            case COLLABORATOR -> TeamMemberLayer.PLANNING;
        };
    }
}
