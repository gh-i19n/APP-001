package org.i19n.eventorch.modules.invitation.infrastructure.repository;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderInvitationRepository
    extends JpaRepository<ProviderInvitation, UUID>, JpaSpecificationExecutor<ProviderInvitation> {

    Optional<ProviderInvitation> findByToken(String token);

    Optional<ProviderInvitation> findByServiceIdAndProviderIdAndStatus(
        UUID serviceId,
        UUID providerId,
        InvitationStatus status
    );

    List<ProviderInvitation> findByExpiresAtBeforeAndStatus(Instant cutoff, InvitationStatus status);
}
