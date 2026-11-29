package org.i19n.eventorch.modules.event.intake.application.extraction.model;

import java.util.Locale;
import java.util.Set;

/** Distinguishes actual dietary details from yes/no extraction placeholders. */
public final class DietaryAccommodationText {
    private static final Set<String> NON_DESCRIPTIVE_VALUES =
        Set.of("true", "false", "yes", "no", "unknown", "n/a");

    private DietaryAccommodationText() { }

    public static boolean needsClarification(String value) {
        return value != null
            && NON_DESCRIPTIVE_VALUES.contains(value.trim().toLowerCase(Locale.ROOT));
    }

    public static String display(String value) {
        if (value == null || value.isBlank()) return "Not specified in the brief";
        return needsClarification(value) ? "Details need clarification" : value.trim();
    }
}
