package org.i19n.eventorch.modules.event.planning.domain.enums;

/** Tracks an RFP from preparation through vendor award without exposing provider delivery state. */
public enum ProcurementRfpStatus {
    DRAFT,
    ISSUED,
    RESPONSES_RECEIVED,
    EVALUATION,
    RECOMMENDED,
    AWARDED,
    CLOSED,
    CANCELLED
}
