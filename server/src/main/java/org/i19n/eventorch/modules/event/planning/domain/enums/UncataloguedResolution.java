package org.i19n.eventorch.modules.event.planning.domain.enums;

/** How a planner disposed of scope the catalog had no service for. */
public enum UncataloguedResolution {

    /** Still needs a decision. Blocks estimate acceptance. */
    UNRESOLVED,

    /** Mapped onto a catalog service the model failed to select. */
    MAPPED,

    /** Accepted as a plan-local service for this event only. */
    ONE_OFF
}
