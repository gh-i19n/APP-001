package org.i19n.eventorch.modules.event.planning.domain.enums;

public enum EventPlanStatus {

    DRAFT,
    EXTRACTION_PENDING,
    EXTRACTION_COMPLETE,
    NEEDS_PLANNER_REVIEW,
    PLANNING_READY,
    PLANNING_APPROVED,
    UNSUPPORTED_EVENT_TYPE,
    FAILED_EXTRACTION
}
