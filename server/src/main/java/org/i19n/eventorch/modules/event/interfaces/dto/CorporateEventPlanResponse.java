package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;

import java.time.Instant;
import java.util.UUID;

public record CorporateEventPlanResponse(
    UUID id,
    UUID briefId,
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
        org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan plan) {
        return new CorporateEventPlanResponse(
            plan.getId(), plan.getBriefId(), plan.getEventId(),
            plan.getEventName(), plan.getCategory(), plan.getPrimarySubtype(),
            plan.getStatus(),
            plan.getPlanningReadinessScore(),
            plan.getCoordinationReadinessScore(),
            plan.getExecutionReadinessScore(),
            plan.getCreatedAt(), plan.getUpdatedAt(), plan.getApprovedAt()
        );
    }
}
