package org.i19n.eventorch.modules.event.domain.event;

import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.time.Instant;
import java.util.UUID;

public record PlanApprovedEvent(
    UUID eventId,
    EventType eventType,
    Instant approvedAt
) {}
