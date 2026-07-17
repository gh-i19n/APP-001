package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationMembershipRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The ONE canonical org-membership lookup. Every authorization decision that
 * asks "what is this user in this organization?" goes through here — never a
 * direct role-string compare. Authorization stays DB-backed (revocation takes
 * effect immediately); tokens/sessions carry resolved claims only for the
 * frontend's benefit.
 */
@Service
@RequiredArgsConstructor
public class MembershipService {

    private final OrganizationMembershipRepository membershipRepository;

    /** The user's ACTIVE membership in the organization, if any. */
    @Transactional(readOnly = true)
    public Optional<OrganizationMembership> find(UUID userId, UUID organizationId) {
        if (userId == null || organizationId == null) {
            return Optional.empty();
        }
        return membershipRepository.findByUserIdAndOrganizationId(userId, organizationId)
            .filter(OrganizationMembership::isActive);
    }

    @Transactional(readOnly = true)
    public boolean isMember(UUID userId, UUID organizationId) {
        return find(userId, organizationId).isPresent();
    }

    @Transactional(readOnly = true)
    public boolean hasClaim(UUID userId, UUID organizationId, OrgClaims.OrgClaim claim) {
        return claimsOf(userId, organizationId).contains(claim);
    }

    /** Resolved claims of the user's ACTIVE membership; empty when not a member. */
    @Transactional(readOnly = true)
    public Set<OrgClaims.OrgClaim> claimsOf(UUID userId, UUID organizationId) {
        return find(userId, organizationId)
            .map(membership -> OrgClaims.claimsFor(membership.getOrgRole()))
            .orElse(Set.of());
    }

    /** All ACTIVE memberships of a user, oldest first. */
    @Transactional(readOnly = true)
    public List<OrganizationMembership> membershipsOf(UUID userId) {
        return membershipRepository.findByUserIdOrderByCreatedAtAsc(userId).stream()
            .filter(OrganizationMembership::isActive)
            .toList();
    }

    /**
     * The membership a token must be pinned to, or 401. Used by login, refresh,
     * and org-switch — a revoked/suspended membership fails the whole request.
     */
    @Transactional(readOnly = true)
    public OrganizationMembership requireActive(UUID userId, UUID organizationId) {
        return find(userId, organizationId)
            .orElseThrow(() -> new BadCredentialsException(
                "No active membership in this organization."));
    }

    /** Default org context for a fresh login: the oldest ACTIVE membership. */
    @Transactional(readOnly = true)
    public OrganizationMembership defaultMembership(User user) {
        return membershipsOf(user.getId()).stream()
            .findFirst()
            .orElseThrow(() -> new BadCredentialsException(
                "No active organization membership."));
    }

    @Transactional
    public OrganizationMembership create(UUID userId, UUID organizationId, OrgRole role) {
        OrganizationMembership membership = new OrganizationMembership();
        membership.setUserId(userId);
        membership.setOrganizationId(organizationId);
        membership.setOrgRole(role);
        membership.setStatus(MembershipStatus.ACTIVE);
        return membershipRepository.save(membership);
    }

    /**
     * Ensures the user holds an ACTIVE membership in the organization, creating
     * an ORG_MEMBER one when absent. Never changes an existing membership's
     * role — joining via an event invite must not elevate or demote anyone.
     */
    @Transactional
    public OrganizationMembership ensureMember(UUID userId, UUID organizationId) {
        return membershipRepository.findByUserIdAndOrganizationId(userId, organizationId)
            .map(existing -> {
                if (!existing.isActive()) {
                    throw new BadCredentialsException(
                        "This account's membership in the organization is suspended.");
                }
                return existing;
            })
            .orElseGet(() -> create(userId, organizationId, OrgRole.ORG_MEMBER));
    }
}
