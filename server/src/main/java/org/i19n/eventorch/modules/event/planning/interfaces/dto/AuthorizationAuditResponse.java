package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.AuthorizationAudit;

import java.time.Instant;
import java.util.UUID;

/** Safe governance view of one authorization decision. */
public record AuthorizationAuditResponse(
    UUID id, UUID eventId, UUID userId, String action, String decision,
    String role, String reason, Instant occurredAt
) {
    /** Maps the append-only domain record to an HTTP response. */
    public static AuthorizationAuditResponse from(AuthorizationAudit audit) {
        return new AuthorizationAuditResponse(
            audit.getId(), audit.getEventId(), audit.getUserId(), audit.getAction(),
            audit.getDecision(), audit.getRole(), audit.getReason(), audit.getCreatedAt());
    }
}
