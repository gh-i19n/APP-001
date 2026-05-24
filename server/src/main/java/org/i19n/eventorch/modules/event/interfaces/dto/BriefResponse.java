package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;

import java.time.Instant;
import java.util.UUID;

public record BriefResponse(
    UUID id,
    UUID eventId,
    String sourceType,
    EventPlanStatus status,
    Instant createdAt,
    Instant updatedAt,
    String rawTextPreview
) {

    public static BriefResponse from(PlanningBrief brief) {
        String preview = null;
        if (brief.getRawText() != null) {
            preview = brief.getRawText().length() > 200
                ? brief.getRawText().substring(0, 200) + "..."
                : brief.getRawText();
        }
        return new BriefResponse(
            brief.getId(),
            brief.getEventId(),
            brief.getSourceType(),
            brief.getStatus(),
            brief.getCreatedAt(),
            brief.getUpdatedAt(),
            preview
        );
    }
}
