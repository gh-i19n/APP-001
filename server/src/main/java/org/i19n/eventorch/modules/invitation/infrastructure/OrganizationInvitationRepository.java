package org.i19n.eventorch.modules.invitation.infrastructure;

import jakarta.persistence.LockModeType;
import org.i19n.eventorch.modules.invitation.domain.OrganizationInvitation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizationInvitationRepository extends JpaRepository<OrganizationInvitation, UUID> {

    Optional<OrganizationInvitation> findByToken(String token);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select invitation from OrganizationInvitation invitation where invitation.token = :token")
    Optional<OrganizationInvitation> findByTokenForUpdate(@Param("token") String token);

    Optional<OrganizationInvitation> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<OrganizationInvitation> findByOrganizationIdAndStatusOrderByCreatedAtDesc(
        UUID organizationId, String status);

    boolean existsByOrganizationIdAndEmailAndStatus(UUID organizationId, String email, String status);
}
