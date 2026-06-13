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
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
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

    /**
     * Sends a workspace invitation, or — if the email already belongs to a registered user —
     * skips the invitation flow and adds them directly to the event team.
     *
     * @return the created invitation, or empty if the user already existed and was directly added
     */
    @Transactional
    public Optional<WorkspaceInvitation> send(
        UUID eventId,
        UUID invitedByUserId,
        String email,
        String displayName,
        EventRole eventRole
    ) {
        eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));

        String normalizedEmail = email.toLowerCase().trim();
        EventRole role = eventRole != null ? eventRole : EventRole.COLLABORATOR;

        // User already has an account — add them to the team directly, no invitation needed
        Optional<User> existingUser = userRepository.findByEmail(normalizedEmail);
        if (existingUser.isPresent()) {
            User user = existingUser.get();
            if ("ORG_ADMIN".equals(user.getRole())) {
                throw new IllegalArgumentException(
                    "This user is the organization admin and already has full access to all events."
                );
            }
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
            return Optional.empty();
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
        return Optional.of(invitation);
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
                User newUser = new User();
                newUser.setId(UUID.randomUUID());
                newUser.setOrganizationId(event.getOrganizationId());
                newUser.setEmail(invitation.getEmail());
                newUser.setPasswordHash(passwordEncoder.encode(password));
                newUser.setFirstName(fn);
                newUser.setLastName(ln);
                newUser.setRole("ORG_MEMBER");
                newUser.setOnboardingCompleted(true);
                return userRepository.save(newUser);
            });

        EventRole role = EventRole.valueOf(invitation.getEventRole());

        teamMemberRepository.findByUserIdAndEventId(user.getId(), invitation.getEventId())
            .ifPresentOrElse(
                m -> m.setEventRole(role),
                () -> {
                    EventTeamMember member = new EventTeamMember();
                    member.setId(UUID.randomUUID());
                    member.setEventId(invitation.getEventId());
                    member.setUserId(user.getId());
                    member.setName(user.getFirstName() + " " + user.getLastName());
                    member.setEmail(user.getEmail());
                    member.setEventRole(role);
                    member.setOrgType(OrgType.INTERNAL);
                    member.setLayer(defaultLayer(role));
                    teamMemberRepository.save(member);
                }
            );

        invitation.setStatus("ACCEPTED");
        invitationRepository.save(invitation);

        return authTokenService.issueTokens(user, event.getOrganizationId());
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
