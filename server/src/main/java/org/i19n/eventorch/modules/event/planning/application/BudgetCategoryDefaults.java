package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Canonical capability → budget-category display names. Budget-line categories
 * stay free text (they pass through from service categories), but every surface
 * that suggests or derives a category must use this single map so the estimate
 * bridge, the budget UI suggestions, and category rollups agree on spelling.
 */
public final class BudgetCategoryDefaults {

    public static final String UNCATEGORISED = "Uncategorised";

    private static final Map<EventCapability, String> CATEGORY_BY_CAPABILITY =
        new EnumMap<>(Map.of(
            EventCapability.EVENT_DEFINITION, "Event Definition",
            EventCapability.PROGRAMME_AND_EXPERIENCE, "Programme & Experience",
            EventCapability.VENUE_AND_PRODUCTION, "Venue & Production",
            EventCapability.GUEST_MANAGEMENT, "Guest Management",
            EventCapability.HOSPITALITY_AND_TRAVEL, "Hospitality & Travel",
            EventCapability.MARKETING_AND_COMMS, "Marketing & Comms",
            EventCapability.COMMERCIAL_AND_PROCUREMENT, "Commercial & Procurement",
            EventCapability.RISK_AND_COMPLIANCE, "Risk & Compliance",
            EventCapability.TEAM_AND_DELIVERY, "Team & Delivery"
        ));

    private BudgetCategoryDefaults() {
    }

    /** Display category for a capability, or {@link #UNCATEGORISED} when null. */
    public static String categoryFor(EventCapability capability) {
        if (capability == null) {
            return UNCATEGORISED;
        }
        return CATEGORY_BY_CAPABILITY.getOrDefault(capability, UNCATEGORISED);
    }

    /** All suggested category names, in capability declaration order. */
    public static List<String> suggestedCategories() {
        return Arrays.stream(EventCapability.values())
            .map(CATEGORY_BY_CAPABILITY::get)
            .toList();
    }
}
