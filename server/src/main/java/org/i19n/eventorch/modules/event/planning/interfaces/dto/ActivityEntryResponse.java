package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.ActivityEntry;

import java.time.Instant;
import java.util.UUID;

public record ActivityEntryResponse(
    UUID id,
    UUID eventId,
    String activityType,
    String entityType,
    UUID entityId,
    UUID actorId,
    String summary,
    String detailsJson,
    Instant createdAt
) {
    public static ActivityEntryResponse from(ActivityEntry entry) {
        return new ActivityEntryResponse(
            entry.getId(),
            entry.getEventId(),
            entry.getActivityType(),
            entry.getEntityType(),
            entry.getEntityId(),
            entry.getActorId(),
            entry.getSummary(),
            entry.getDetailsJson(),
            entry.getCreatedAt()
        );
    }
}
