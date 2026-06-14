package org.i19n.eventorch.modules.invitation.interfaces.dto;

import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;

import java.time.Instant;
import java.util.UUID;

public record PortalAccessResponse(
    UUID id,
    String audience,
    String accessStatus,
    UUID clientContactId,
    UUID providerId,
    String displayName,
    String email,
    String token,
    Instant invitedAt,
    Instant activatedAt,
    Instant revokedAt,
    Instant lastAccessedAt
) {
    public static PortalAccessResponse from(ExternalPortalAccess access) {
        return new PortalAccessResponse(
            access.getId(),
            access.getAudience().name(),
            access.getAccessStatus().name(),
            access.getClientContactId(),
            access.getProviderId(),
            access.getDisplayName(),
            access.getEmail(),
            access.getToken(),
            access.getInvitedAt(),
            access.getActivatedAt(),
            access.getRevokedAt(),
            access.getLastAccessedAt()
        );
    }
}
