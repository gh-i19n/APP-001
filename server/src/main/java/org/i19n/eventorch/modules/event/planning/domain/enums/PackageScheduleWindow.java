package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Describes when a provider service supports event operations. Package coverage
 * is the derived summary of its active provider services.
 *
 * <p>This is event coverage, not the preparation or readiness date range.
 */
public enum PackageScheduleWindow {

    PRE_EVENT,
    HYBRID,
    EVENT_DAY,
    POST_EVENT
}
