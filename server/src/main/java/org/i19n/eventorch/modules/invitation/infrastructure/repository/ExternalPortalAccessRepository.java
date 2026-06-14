package org.i19n.eventorch.modules.invitation.infrastructure.repository;

import org.i19n.eventorch.modules.invitation.application.port.ExternalPortalAccessPort;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExternalPortalAccessRepository
    extends JpaRepository<ExternalPortalAccess, UUID>, ExternalPortalAccessPort {

    @Override
    default ExternalPortalAccess savePortalAccess(ExternalPortalAccess access) {
        return save(access);
    }

    @Override
    default Optional<ExternalPortalAccess> findPortalAccessById(UUID accessId) {
        return findById(accessId);
    }

    @Override
    Optional<ExternalPortalAccess> findByToken(String token);

    @Override
    Optional<ExternalPortalAccess> findByEventIdAndAudienceAndClientContactId(
        UUID eventId,
        PortalAudience audience,
        UUID clientContactId
    );

    @Override
    Optional<ExternalPortalAccess> findByEventIdAndAudienceAndProviderId(
        UUID eventId,
        PortalAudience audience,
        UUID providerId
    );

    @Override
    List<ExternalPortalAccess> findByEventIdAndAudienceOrderByCreatedAtAsc(
        UUID eventId,
        PortalAudience audience
    );
}
