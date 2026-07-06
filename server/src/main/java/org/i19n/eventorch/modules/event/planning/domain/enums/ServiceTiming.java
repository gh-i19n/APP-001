package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Classifies when a service executes relative to the event day.
 * Drives sequencing, grouping, and timeline visualization.
 */
public enum ServiceTiming {

    /** Setup / preparation activities before the event day. */
    PRE_EVENT,

    /** Activities that occur on the day of the event. */
    EVENT_DAY,

    /** Activities that span both pre-event preparation and on-the-day execution. */
    HYBRID,

    /** Wrap-up / tear-down activities after the event. */
    POST_EVENT
}
