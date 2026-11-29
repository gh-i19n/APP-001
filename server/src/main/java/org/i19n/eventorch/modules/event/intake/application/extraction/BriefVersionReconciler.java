package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.planning.GapType;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionMode;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Compares two versions of one brief without publishing disputed values early. */
@Component
public class BriefVersionReconciler {
    private static final Set<String> REVIEW_METADATA = Set.of(
        "assumptions", "clarificationQuestions", "contradictions", "overallConfidence");
    private final JsonMapper mapper = JsonMapper.builder().build();

    public Reconciliation reconcile(UUID eventId, int version,
        CorporateEventNormalization current, CorporateEventNormalization updated) {
        ObjectNode merged = mapper.valueToTree(updated);
        ObjectNode previous = mapper.valueToTree(current);
        List<PlanningIssue> issues = new ArrayList<>();
        compare(eventId, version, "", previous, merged, issues);
        return new Reconciliation(mapper.treeToValue(merged, CorporateEventNormalization.class), issues);
    }

    private void compare(UUID eventId, int version, String path,
        ObjectNode previous, ObjectNode merged, List<PlanningIssue> issues) {
        previous.properties().forEach(entry -> {
            String key = entry.getKey();
            if (path.isEmpty() && REVIEW_METADATA.contains(key)) return;
            String fieldPath = path.isEmpty() ? key : path + "." + key;
            JsonNode oldValue = entry.getValue();
            JsonNode newValue = merged.get(key);
            if (isMissing(oldValue)) return;
            if (isMissing(newValue)) {
                // An omitted fact is not a statement that the old fact was revoked.
                merged.set(key, oldValue.deepCopy());
                return;
            }
            if (oldValue.isObject() && newValue.isObject()) {
                compare(eventId, version, fieldPath, (ObjectNode) oldValue,
                    (ObjectNode) newValue, issues);
            } else if (!oldValue.equals(newValue)) {
                issues.add(issue(eventId, version, fieldPath, newValue));
                merged.set(key, oldValue.deepCopy());
            }
        });
    }

    private boolean isMissing(JsonNode value) {
        return value == null || value.isNull()
            || value.isArray() && value.isEmpty()
            || value.isString() && value.asString().isBlank();
    }

    private PlanningIssue issue(UUID eventId, int version, String path, JsonNode proposed) {
        PlanningIssue issue = new PlanningIssue();
        issue.setEventId(eventId);
        issue.setFieldPath(path);
        issue.setQuestion("Brief version " + version + " changes " + label(path)
            + ". Which value should the Understanding use?");
        issue.setReason("The uploaded brief and the current Understanding give different values.");
        issue.setSeverity(PlanningIssue.PlanningIssueSeverity.MEDIUM);
        issue.setSource(PlanningIssue.PlanningIssueSource.AI_INFERRED);
        issue.setResolutionItemType(ResolutionItemType.CONFLICTING_INFORMATION);
        issue.setGapType(GapType.DECISION_GAP);
        issue.setResolutionMode(mode(path, proposed));
        issue.setProposedValue(proposed.isArray() || proposed.isObject()
            ? proposed.toString() : proposed.asString());
        issue.setBriefVersionContradiction(true);
        return issue;
    }

    private ResolutionMode mode(String path, JsonNode value) {
        if (value.isArray() || value.isObject()) return ResolutionMode.TEXT;
        if (path.equals("budget.total")) return ResolutionMode.MONEY;
        if (value.isBoolean()) return ResolutionMode.BOOLEAN;
        if (value.isNumber()) return ResolutionMode.NUMBER;
        return ResolutionMode.TEXT;
    }

    private String label(String path) {
        String leaf = path.substring(path.lastIndexOf('.') + 1)
            .replaceAll("([a-z])([A-Z])", "$1 $2").toLowerCase(java.util.Locale.ROOT);
        return switch (path) {
            case "eventIdentity.eventName" -> "the event name";
            case "eventIdentity.dates" -> "the event dates";
            case "audience.onsitePlanningCount" -> "the on-site attendee count";
            case "objectives.kpis" -> "the event KPIs";
            default -> "the " + leaf;
        };
    }

    public record Reconciliation(CorporateEventNormalization understanding,
        List<PlanningIssue> issues) {}
}
