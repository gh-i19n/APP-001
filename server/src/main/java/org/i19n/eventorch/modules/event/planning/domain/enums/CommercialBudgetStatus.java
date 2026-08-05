package org.i19n.eventorch.modules.event.planning.domain.enums;

/** Tracks the event's executable commercial plan across later lifecycle stages. */
public enum CommercialBudgetStatus {
    DRAFT,
    READY_FOR_BASELINE,
    BASELINED,
    UNDER_CONTROL,
    RECONCILING,
    CLOSED
}

