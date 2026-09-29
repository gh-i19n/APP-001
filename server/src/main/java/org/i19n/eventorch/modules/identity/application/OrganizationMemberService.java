package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.port.OrgMembershipEventCleanupPort;
import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationMembershipRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Org-level membership management for the Collaborators surface. Operates on
 * {@link OrganizationMembership} rows — never on the shared identity. Adding a
 * member attaches an EXISTING account to the org (identities are minted only
 * through event invites); removing deletes the membership and the user's event
 * team rows within the org, but leaves the identity intact.
 */
@Service
@RequiredArgsConstructor
public class OrganizationMemberService {

    private final UserRepository userRepository;
    private final OrganizationMembershipRepository membershipRepository;
    private final OrgMembershipEventCleanupPort eventCleanupPort;

    public record MemberDto(
        UUID userId, String firstName, String lastName, String email, String orgRole, String membershipStatus) {}

    @Transactional(readOnly = true)
    public List<MemberDto> listMembers(UUID organizationId) {
        List<OrganizationMembership> memberships = membershipRepository.findByOrganizationId(organizationId);
        Map<UUID, User> usersById = userRepository.findAllById(
                memberships.stream().map(OrganizationMembership::getUserId).toList()).stream()
            .collect(Collectors.toMap(User::getId, Function.identity()));
        return memberships.stream()
            .map(membership -> {
                User user = usersById.get(membership.getUserId());
                return user == null ? null : new MemberDto(
                    user.getId(), user.getFirstName(), user.getLastName(),
                    user.getEmail(), membership.getOrgRole().name(), membership.getStatus().name());
            })
            .filter(dto -> dto != null)
            .sorted((a, b) -> {
                int last = safe(a.lastName()).compareToIgnoreCase(safe(b.lastName()));
                return last != 0 ? last : safe(a.firstName()).compareToIgnoreCase(safe(b.firstName()));
            })
            .toList();
    }

    @Transactional
    public MemberDto addMember(UUID organizationId, String email, OrgRole role) {
        String normalizedEmail = email.trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail)
            .orElseThrow(() -> new IllegalArgumentException(
                "No account with email " + email + ". Invite them to an event to create an account."));

        membershipRepository.findByUserIdAndOrganizationId(user.getId(), organizationId)
            .ifPresent(existing -> {
                throw new IllegalArgumentException(email + " is already a member of this organization.");
            });

        OrganizationMembership membership = new OrganizationMembership();
        membership.setUserId(user.getId());
        membership.setOrganizationId(organizationId);
        membership.setOrgRole(role != null ? role : OrgRole.ORG_MEMBER);
        membership.setStatus(MembershipStatus.ACTIVE);
        membershipRepository.save(membership);

        return new MemberDto(user.getId(), user.getFirstName(), user.getLastName(),
            user.getEmail(), membership.getOrgRole().name(), membership.getStatus().name());
    }

    @Transactional
    public MemberDto updateMemberRole(UUID organizationId, UUID userId, OrgRole role) {
        OrganizationMembership membership = requireMembership(organizationId, userId);
        if (membership.getOrgRole() == OrgRole.ORG_ADMIN && role != OrgRole.ORG_ADMIN) {
            guardLastAdmin(organizationId);
        }
        membership.setOrgRole(role);
        membershipRepository.save(membership);
        User user = userRepository.findById(userId).orElseThrow();
        return new MemberDto(user.getId(), user.getFirstName(), user.getLastName(),
            user.getEmail(), membership.getOrgRole().name(), membership.getStatus().name());
    }

    @Transactional
    public void removeMember(UUID organizationId, UUID userId) {
        OrganizationMembership membership = requireMembership(organizationId, userId);
        if (membership.getOrgRole() == OrgRole.ORG_ADMIN) {
            guardLastAdmin(organizationId);
        }
        membershipRepository.delete(membership);
        // Drop their event team rows in this org so they lose event access too;
        // the identity itself is never deleted (they may belong to other orgs).
        eventCleanupPort.removeUserFromOrganizationEvents(userId, organizationId);
    }

    private OrganizationMembership requireMembership(UUID organizationId, UUID userId) {
        return membershipRepository.findByUserIdAndOrganizationId(userId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Member not found: " + userId));
    }

    private void guardLastAdmin(UUID organizationId) {
        long admins = membershipRepository.countByOrganizationIdAndOrgRoleAndStatus(
            organizationId, OrgRole.ORG_ADMIN, MembershipStatus.ACTIVE);
        if (admins <= 1) {
            throw new IllegalArgumentException(
                "This organization must keep at least one admin.");
        }
    }

    private static String safe(String value) {
        return value != null ? value : "";
    }
}
