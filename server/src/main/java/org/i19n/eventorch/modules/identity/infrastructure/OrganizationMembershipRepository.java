package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.MembershipStatus;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationMembership;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizationMembershipRepository extends JpaRepository<OrganizationMembership, UUID> {

    Optional<OrganizationMembership> findByUserIdAndOrganizationId(UUID userId, UUID organizationId);

    List<OrganizationMembership> findByUserIdOrderByCreatedAtAsc(UUID userId);

    List<OrganizationMembership> findByOrganizationId(UUID organizationId);

    long countByOrganizationIdAndOrgRoleAndStatus(
        UUID organizationId, OrgRole orgRole, MembershipStatus status);
}
