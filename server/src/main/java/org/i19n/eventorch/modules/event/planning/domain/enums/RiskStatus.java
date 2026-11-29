package org.i19n.eventorch.modules.event.planning.domain.enums;

/** A risk remains distinct from a delivery issue or a package health label. */
public enum RiskStatus {
    CANDIDATE,
    ACTIVE,
    TREATING,
    MONITORING,
    ESCALATED,
    REALIZED,
    ACCEPTED,
    CLOSED,
    DISMISSED
}
