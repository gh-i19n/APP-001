package org.i19n.eventorch.modules.invitation.application.port;

import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExternalPortalAccessPort {
    ExternalPortalAccess savePortalAccess(ExternalPortalAccess access);

    Optional<ExternalPortalAccess> findPortalAccessById(UUID accessId);

    Optional<ExternalPortalAccess> findByToken(String token);

    Optional<ExternalPortalAccess> findByEventIdAndAudienceAndClientContactId(
        UUID eventId,
        PortalAudience audience,
        UUID clientContactId
    );

    Optional<ExternalPortalAccess> findByEventIdAndAudienceAndProviderId(
        UUID eventId,
        PortalAudience audience,
        UUID providerId
    );

    List<ExternalPortalAccess> findByEventIdAndAudienceOrderByCreatedAtAsc(
        UUID eventId,
        PortalAudience audience
    );
}
