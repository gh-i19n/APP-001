package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.List;
import java.util.Set;
import static org.i19n.eventorch.modules.briefauthoring.domain.BriefField.*;

/** Minimum developed content, independent of whether factual choices are decided. */
public final class BriefGenerationRequirements {
    private BriefGenerationRequirements() {}
    private static final List<BriefField> CORE = List.of(EVENT_NAME, EVENT_KIND, PURPOSE, SUCCESS, AUDIENCE, EXPERIENCE,
        PROGRAMME, INCLUSIONS, DELIVERABLES, BUDGET_NOTES, COMMERCIAL_CONTROLS, DEADLINES, GOVERNANCE,
        ACCESSIBILITY, RISKS, CONTINGENCIES, EVALUATION, OPEN_DECISIONS);
    private static final Set<BriefField> STRUCTURED = Set.of(SUCCESS, PROGRAMME, DELIVERABLES, RISKS, DEADLINES, OPEN_DECISIONS);

    public static List<String> incomplete(BriefContent content) {
        return CORE.stream().filter(key -> {
            String value = content.field(key).map(BriefContent.Field::value).orElse(null);
            if (value == null || value.isBlank()) return true;
            if (value.strip().matches("(?i)(tbd|tbc|unknown|not specified|not provided|to be confirmed|not applicable|n/a)[.\\s]*")) return true;
            if (key == EVENT_NAME || key == EVENT_KIND) return false;
            if (value.strip().length() < 40) return true;
            return STRUCTURED.contains(key) && value.lines().filter(line -> !line.isBlank()).count() < 2;
        }).map(key -> key.label).toList();
    }
}
