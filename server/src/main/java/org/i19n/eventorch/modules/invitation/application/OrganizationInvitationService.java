package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.application.AuthenticationTokenService;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.application.OrganizationMemberService;
import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationMembershipRepository;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.invitation.domain.OrganizationInvitation;
import org.i19n.eventorch.modules.invitation.infrastructure.OrganizationInvitationRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationInvitationService {

    private final ApplicationTime applicationTime;

    public record SendResult(
        String outcome,
        OrganizationMemberService.MemberDto member,
        OrganizationInvitation invitation,
        Organization organization,
        String inviterName,
        String deliveryStatus,
        String inviteUrl
    ) {}

    private final OrganizationInvitationRepository invitationRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final OrganizationMemberService memberService;
    private final MembershipService membershipService;
    private final AuthenticationTokenService authenticationTokenService;
    private final PasswordEncoder passwordEncoder;
    private final OrganizationInvitationEmailService emailService;

    @Transactional
    public SendResult send(UUID organizationId, UUID invitedByUserId, String email, OrgRole role) {
        String normalizedEmail = normalizeEmail(email);
        OrgRole requestedRole = role != null ? role : OrgRole.ORG_MEMBER;
        Organization organization = requireOrganization(organizationId);
        String inviterName = resolveUserName(invitedByUserId);

        var existingUser = userRepository.findByEmailForUpdate(normalizedEmail);
        if (existingUser.isPresent()) {
            OrganizationMembership membership = membershipRepository
                .findByUserIdAndOrganizationId(existingUser.get().getId(), organizationId)
                .orElse(null);
            if (membership != null) {
                throw new IllegalArgumentException(membership.getStatus() == MembershipStatus.SUSPENDED
                    ? "This account already has a suspended membership. Restore it before adding the person."
                    : "This person is already a member of this organization.");
            }
            var member = memberService.addMember(organizationId, normalizedEmail, requestedRole);
            String delivery = emailService.sendMemberAddedNotice(normalizedEmail, organization, requestedRole.name());
            return new SendResult("DIRECTLY_ADDED", member, null, organization, inviterName, delivery, null);
        }

        if (invitationRepository.existsByOrganizationIdAndEmailAndStatus(
            organizationId, normalizedEmail, "PENDING")) {
            throw new IllegalArgumentException("An invitation for this email is already pending.");
        }

        OrganizationInvitation invitation = new OrganizationInvitation();
        invitation.setId(UUID.randomUUID());
        invitation.setOrganizationId(organizationId);
        invitation.setInvitedByUserId(invitedByUserId);
        invitation.setEmail(normalizedEmail);
        invitation.setOrgRole(requestedRole.name());
        invitation.setToken(UUID.randomUUID().toString().replace("-", ""));
        invitation.setStatus("PENDING");
        invitation.setExpiresAt(applicationTime.now().plus(7, ChronoUnit.DAYS));
        invitation = invitationRepository.saveAndFlush(invitation);
        String delivery = emailService.send(invitation, organization, inviterName);
        invitation.setDeliveryStatus(delivery);
        invitation = invitationRepository.save(invitation);
        return new SendResult(
            "INVITE_CREATED", null, invitation, organization, inviterName,
            delivery, emailService.inviteUrl(invitation.getToken()));
    }

    @Transactional(readOnly = true)
    public List<OrganizationInvitation> list(UUID organizationId) {
        return invitationRepository.findByOrganizationIdAndStatusOrderByCreatedAtDesc(
            organizationId, "PENDING");
    }

    @Transactional
    public SendResult resend(UUID organizationId, UUID invitationId) {
        OrganizationInvitation invitation = invitationRepository
            .findByIdAndOrganizationId(invitationId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Organization invitation not found."));
        if (!"PENDING".equals(invitation.getStatus())) {
            throw new IllegalStateException("Only pending invitations can be resent.");
        }
        if (invitation.getExpiresAt().isBefore(applicationTime.now())) {
            invitation.setToken(UUID.randomUUID().toString().replace("-", ""));
            invitation.setExpiresAt(applicationTime.now().plus(7, ChronoUnit.DAYS));
        }
        Organization organization = requireOrganization(organizationId);
        String delivery = emailService.send(invitation, organization,
            resolveUserName(invitation.getInvitedByUserId()));
        invitation.setDeliveryStatus(delivery);
        invitation = invitationRepository.save(invitation);
        return new SendResult("INVITE_CREATED", null, invitation, organization,
            resolveUserName(invitation.getInvitedByUserId()), delivery,
            emailService.inviteUrl(invitation.getToken()));
    }

    @Transactional
    public void revoke(UUID organizationId, UUID invitationId) {
        OrganizationInvitation invitation = invitationRepository
            .findByIdAndOrganizationId(invitationId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Organization invitation not found."));
        if (!"PENDING".equals(invitation.getStatus())) {
            throw new IllegalStateException("Only pending invitations can be revoked.");
        }
        invitation.setStatus("REVOKED");
        invitationRepository.save(invitation);
    }

    @Transactional(readOnly = true)
    public OrganizationInvitation getByToken(String token) {
        OrganizationInvitation invitation = invitationRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Organization invitation not found."));
        if (!"PENDING".equals(invitation.getStatus()) || invitation.getExpiresAt().isBefore(applicationTime.now())) {
            throw new IllegalStateException("This organization invitation is expired or no longer valid.");
        }
        return invitation;
    }

    @Transactional
    public AuthenticationResult accept(String token, String password, String firstName, String lastName) {
        OrganizationInvitation invitation = invitationRepository.findByTokenForUpdate(token)
            .orElseThrow(() -> new IllegalArgumentException("Organization invitation not found."));
        if (!"PENDING".equals(invitation.getStatus())) {
            throw new IllegalStateException("This organization invitation has already been used.");
        }
        if (invitation.getExpiresAt().isBefore(applicationTime.now())) {
            throw new IllegalStateException("This organization invitation has expired. Ask an admin to resend it.");
        }

        Organization organization = requireOrganization(invitation.getOrganizationId());
        User user = userRepository.findByEmailForUpdate(invitation.getEmail())
            .map(existing -> {
                if (!passwordEncoder.matches(password, existing.getPasswordHash())) {
                    throw new BadCredentialsException("Enter the password for your existing Eventorch account.");
                }
                return existing;
            })
            .orElseGet(() -> {
                User newUser = new User();
                newUser.setId(UUID.randomUUID());
                newUser.setEmail(invitation.getEmail());
                newUser.setPasswordHash(passwordEncoder.encode(password));
                newUser.setFirstName(firstName == null || firstName.isBlank() ? "Invited" : firstName.trim());
                newUser.setLastName(lastName == null || lastName.isBlank() ? "Member" : lastName.trim());
                newUser.setOnboardingCompleted(true);
                return userRepository.save(newUser);
            });

        OrganizationMembership membership = membershipRepository
            .findByUserIdAndOrganizationId(user.getId(), organization.getId())
            .orElseGet(() -> membershipService.create(
                user.getId(), organization.getId(), OrgRole.valueOf(invitation.getOrgRole())));
        if (!membership.isActive()) {
            throw new BadCredentialsException("Your membership in this organization is suspended. Contact an admin.");
        }

        invitation.setStatus("ACCEPTED");
        invitationRepository.save(invitation);
        return authenticationTokenService.issueTokens(user, membership);
    }

    @Transactional(readOnly = true)
    public Organization resolveOrganization(UUID organizationId) {
        return requireOrganization(organizationId);
    }

    @Transactional(readOnly = true)
    public String resolveInviterName(UUID userId) {
        return resolveUserName(userId);
    }

    @Transactional(readOnly = true)
    public String inviteUrl(String token) {
        return emailService.inviteUrl(token);
    }

    private Organization requireOrganization(UUID organizationId) {
        return organizationRepository.findById(organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Organization not found."));
    }

    private String resolveUserName(UUID userId) {
        return userId == null ? "An organization administrator" : userRepository.findById(userId)
            .map(user -> (user.getFirstName() + " " + user.getLastName()).trim())
            .filter(name -> !name.isBlank())
            .orElse("An organization administrator");
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Enter a valid email address.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
