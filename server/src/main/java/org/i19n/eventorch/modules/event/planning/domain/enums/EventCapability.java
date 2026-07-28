package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * The seven headings an event's money and work are accountable under.
 *
 * A capability is the single grouping the whole system agrees on: the budget
 * files money under it, and Coordination files delivery under it. Beneath a
 * capability sit two independent kinds of work — external services bought from
 * a provider, and internal tasks the event team does itself. They are siblings,
 * never nested.
 *
 * EVENT_DEFINITION and COMMERCIAL_AND_PROCUREMENT were removed: both held only
 * work that duplicated something already tracked (Concept-stage decisions, and
 * the per-service proposal/approval lifecycle). A cost that matches no
 * capability now carries null rather than falling through to a catch-all,
 * because filing real money under a convenient heading is the failure this
 * model exists to prevent.
 */
public enum EventCapability {
    PROGRAMME_AND_EXPERIENCE,
    VENUE_AND_PRODUCTION,
    GUEST_MANAGEMENT,
    HOSPITALITY_AND_TRAVEL,
    MARKETING_AND_COMMS,
    RISK_AND_COMPLIANCE,
    TEAM_AND_DELIVERY
}
