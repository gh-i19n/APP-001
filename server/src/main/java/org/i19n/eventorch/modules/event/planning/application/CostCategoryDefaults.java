package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

/**
 * The codes of the system-seeded chart of accounts, and the bridge from the
 * legacy {@link EventCapability} enum to them.
 *
 * The chart of accounts now lives in the {@code cost_categories} table so an
 * organization can extend it without a code change. Two things still need
 * compile-time names for those seeded rows: the catalog, which maps each
 * workstream template to the category it reports under, and the backfill that
 * translates historical {@code budget_lines.capability_type} values.
 *
 * The seeded codes were chosen to match the enum constants exactly, so that
 * translation is an identity rather than a lookup table that could drift. This
 * class is where that guarantee is written down — if a seeded code is ever
 * renamed, {@link #forLegacyCapability} is the one place that has to change.
 *
 * Supersedes {@code BudgetCategoryDefaults}, whose capability-to-display-name map
 * became the seed data in {@code V115__cost_categories.sql}.
 */
public final class CostCategoryDefaults {

    public static final String EVENT_DEFINITION = "EVENT_DEFINITION";
    public static final String PROGRAMME_AND_EXPERIENCE = "PROGRAMME_AND_EXPERIENCE";
    public static final String VENUE_AND_PRODUCTION = "VENUE_AND_PRODUCTION";
    public static final String GUEST_MANAGEMENT = "GUEST_MANAGEMENT";
    public static final String HOSPITALITY_AND_TRAVEL = "HOSPITALITY_AND_TRAVEL";
    public static final String MARKETING_AND_COMMS = "MARKETING_AND_COMMS";
    public static final String COMMERCIAL_AND_PROCUREMENT = "COMMERCIAL_AND_PROCUREMENT";
    public static final String RISK_AND_COMPLIANCE = "RISK_AND_COMPLIANCE";
    public static final String TEAM_AND_DELIVERY = "TEAM_AND_DELIVERY";

    private CostCategoryDefaults() {
    }

    /**
     * Chart-of-accounts code for a historical capability value, or null when the
     * row never carried one.
     *
     * Null is returned rather than defaulting to a catch-all: a budget line whose
     * capability was never set has no known control account, and the planner must
     * place it. Guessing here would silently file real money under the wrong
     * heading, which is the failure this whole refactor exists to remove.
     */
    public static String forLegacyCapability(EventCapability capability) {
        return capability == null ? null : capability.name();
    }
}
