package org.i19n.eventorch.modules.event.planning.application;

/** Validates the display length of AI and planner supplied risk headlines. */
final class RiskHeadlinePolicy {
    private RiskHeadlinePolicy() {}

    static String clean(String value) {
        if (value == null) return null;
        String headline = value.strip().replaceAll("\\s+", " ");
        if (headline.isBlank() || headline.length() > 160 || headline.split(" ").length > 12)
            return null;
        return headline;
    }
}
