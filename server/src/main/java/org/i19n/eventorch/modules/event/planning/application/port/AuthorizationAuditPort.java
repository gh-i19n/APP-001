package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.AuthorizationAudit;

import java.util.List;
import java.util.UUID;

/** Read boundary for event-scoped authorization evidence. */
public interface AuthorizationAuditPort {
    List<AuthorizationAudit> findByEventIdOrderByCreatedAtDesc(UUID eventId);
}
