package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;

import java.time.Instant;
import java.util.UUID;

public record CorporateEventPlanResponse(
    UUID id,
    UUID eventId,
    String eventName,
    String category,
    CorporateEventSubtype primarySubtype,
    EventPlanStatus status,
    Integer planningReadinessScore,
    Integer coordinationReadinessScore,
    Integer executionReadinessScore,
    Instant createdAt,
    Instant updatedAt,
    Instant approvedAt
) {

    public static CorporateEventPlanResponse from(
        org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan plan) {
        return new CorporateEventPlanResponse(
            plan.getId(), plan.getEventId(),
            plan.getEventName(), plan.getCategory(), plan.getPrimarySubtype(),
            plan.getStatus(),
            plan.getPlanningReadinessScore(),
            plan.getCoordinationReadinessScore(),
            plan.getExecutionReadinessScore(),
            plan.getCreatedAt(), plan.getUpdatedAt(), plan.getApprovedAt()
        );
    }
}
