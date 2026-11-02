package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.List;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import static org.i19n.eventorch.modules.briefauthoring.domain.BriefField.*;

/** Minimum developed content, independent of whether factual choices are decided. */
public final class BriefGenerationRequirements {
    private BriefGenerationRequirements() {}
    private static final List<BriefField> CORE = List.of(EVENT_NAME, EVENT_KIND, PURPOSE, SUCCESS, AUDIENCE, EXPERIENCE,
        PROGRAMME, INCLUSIONS, DELIVERABLES, BUDGET_NOTES, COMMERCIAL_CONTROLS, DEADLINES, GOVERNANCE,
        ACCESSIBILITY, RISKS, CONTINGENCIES, EVALUATION, OPEN_DECISIONS);
    private static final Set<BriefField> STRUCTURED = Set.of(SUCCESS, PROGRAMME, DELIVERABLES, RISKS, DEADLINES, OPEN_DECISIONS);
    private static final int MIN_DEVELOPED_LENGTH = 40;

    public static List<String> incomplete(BriefContent content) {
        Map<String, String> values = new HashMap<>();
        content.fields().forEach(field -> values.put(field.key(), field.value()));
        return incompleteFields(values).stream().map(key -> key.label).toList();
    }

    /** The provider and publication gate share the same required content contract. */
    public static List<BriefField> incompleteFields(Map<String, String> values) {
        return CORE.stream().filter(key -> {
            String value = values.get(key.key);
            if (value == null || value.isBlank()) return true;
            if (value.strip().matches("(?i)(tbd|tbc|unknown|not specified|not provided|to be confirmed|not applicable|n/a)[.\\s]*")) return true;
            if (key == EVENT_NAME || key == EVENT_KIND) return false;
            if (value.strip().length() < MIN_DEVELOPED_LENGTH) return true;
            return STRUCTURED.contains(key) && value.lines().filter(line -> !line.isBlank()).count() < 2;
        }).toList();
    }

    public static String guidance() {
        return "INITIAL content acceptance requirements (unknown dates and budgets do not waive these):\n"
            + CORE.stream().map(key -> key.key + ": "
                + (key == EVENT_NAME || key == EVENT_KIND ? "nonempty, specific text."
                    : "developed event-specific content of at least " + MIN_DEVELOPED_LENGTH + " characters."
                        + (STRUCTURED.contains(key) ? " Include at least two concrete items on separate lines, encoded with \\n in JSON; do not put the entire list in one paragraph." : "")))
                .collect(Collectors.joining("\n"))
            + "\nFor deadlines, always propose a sequence of planning actions with dependencies and proposed decision roles. "
            + "Use relative decision points such as before invitations or before supplier commitments when calendar dates are unknown. "
            + "These are proposed planning steps, not confirmed deadlines. Never leave this section null just because the event date is undecided.";
    }
}
