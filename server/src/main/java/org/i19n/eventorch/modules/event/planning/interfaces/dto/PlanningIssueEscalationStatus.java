package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.time.Instant;
import java.util.UUID;

public record PlanningIssueEscalationStatus(
    UUID escalationId,
    String token,
    String clientEmail,
    String clientName,
    String status,
    Instant expiresAt,
    boolean expired
) {}
