package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.AudienceDerivationCalculator;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefUnderstandingAnswerMergeService {

    private static final Set<String> SAFE_FIELD_PATHS = Set.of(
            "eventIdentity", "objectives", "audience", "venueAndSpaces",
            "programme", "scope", "budget", "communications", "registration",
            "accessibilityAndInclusion", "catering", "accommodation",
            "transportAndLogistics", "avProductionAndTechnology",
            "brandingAndSignage", "sustainability", "complianceAndGovernance",
            "stakeholders", "assumptions", "missingFields",
            "contradictions", "overallConfidence");

    private final PlanningIssuePort issueRepository;
    private final AudienceDerivationCalculator audienceDerivationCalculator;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional(readOnly = true)
    public CorporateEventNormalization mergeResolvedAnswers(
            UUID eventId,
            CorporateEventNormalization normalization) {
        if (normalization == null)
            return CorporateEventNormalization.empty();

        List<PlanningIssue> resolvedIssues = new ArrayList<>();
        resolvedIssues.addAll(issueRepository.findByEventIdAndSourceAndStatus(
                eventId,
                PlanningIssue.PlanningIssueSource.SYSTEM_RULE,
                PlanningIssue.PlanningIssueStatus.RESOLVED));
        resolvedIssues.addAll(issueRepository.findByEventIdAndSourceAndStatus(
                eventId,
                PlanningIssue.PlanningIssueSource.AI_INFERRED,
                PlanningIssue.PlanningIssueStatus.RESOLVED).stream()
                .filter(issue -> issue.getResolutionItemType() == ResolutionItemType.CONFLICTING_INFORMATION)
                .toList());

        if (resolvedIssues.isEmpty())
            return normalization;

        List<CorporateEventNormalization.ClarificationQuestionItem> questions = normalization
                .clarificationQuestions() != null
                        ? new ArrayList<>(normalization.clarificationQuestions())
                        : new ArrayList<>();

        JsonNode root = objectMapper.valueToTree(normalization);

        Set<String> mergedAudienceFields = new HashSet<>();
        Map<String, PlanningIssue> resolvedByQuestion = resolvedIssues.stream()
                .filter(issue -> issue.getQuestion() != null)
                .collect(Collectors.toMap(
                        PlanningIssue::getQuestion,
                        issue -> issue,
                        (existing, _replacement) -> existing));

        Iterator<CorporateEventNormalization.ClarificationQuestionItem> iterator = questions.iterator();
        while (iterator.hasNext()) {
            CorporateEventNormalization.ClarificationQuestionItem item = iterator.next();
            String question = item.question();
            if (question == null)
                continue;

            PlanningIssue resolved = resolvedByQuestion.get(question);
            if (resolved == null)
                continue;

            JsonNode answer = parseAnswerJsonSafely(resolved.getAnswerJson());
            String fieldPath = item.fieldPath();

            if (answer == null || fieldPath == null || fieldPath.isBlank()) {
                if (isSubstantiveAndNotFalse(resolved.getAnswerJson())) {
                    log.warn("Skipping merge for issue {}: {} has no parseable answer or fieldPath",
                            resolved.getId(), question);
                }
                iterator.remove();
                continue;
            }

            if (!isValidFieldPath(fieldPath)) {
                log.warn("Rejected unsafe fieldPath '{}' for issue {}", fieldPath, resolved.getId());
                continue;
            }

            applyAnswerToNode(root, fieldPath, answer);
            trackAudienceMerge(mergedAudienceFields, fieldPath);
            removeContradiction(root, resolved.getQuestion());
            iterator.remove();
            log.debug("Merged answer for issue {} at path {}", resolved.getId(), fieldPath);
        }

        for (PlanningIssue issue : resolvedIssues) {
            // Historical answers cannot overwrite facts from a later source or planner edit.
            if (normalization.contradictions() == null || normalization.contradictions().stream()
                .noneMatch(c -> java.util.Objects.equals(c.resolution(), issue.getQuestion()))) continue;
            JsonNode answer = parseAnswerJsonSafely(issue.getAnswerJson());
            String fieldPath = normalizationFieldPath(issue.getFieldPath());
            if (answer == null || fieldPath == null || !isValidFieldPath(fieldPath)) {
                continue;
            }
            applyAnswerToNode(root, fieldPath, answer);
            trackAudienceMerge(mergedAudienceFields, fieldPath);
            removeContradiction(root, issue.getQuestion());
            log.debug("Merged resolved issue {} at path {}", issue.getId(), fieldPath);
        }

        if (!mergedAudienceFields.isEmpty()) {
            reconcileAudienceNode(root, mergedAudienceFields);
        }

        try {
            return objectMapper.treeToValue(root, CorporateEventNormalization.class);
        } catch (Exception e) {
            log.error("Failed to produce merged normalization: {}. Returning unmerged.", e.getMessage());
            return normalization;
        }
    }

    private void trackAudienceMerge(Set<String> collector, String normalizationPath) {
        if (normalizationPath.startsWith("audience.")) {
            collector.add(normalizationPath.substring("audience.".length()));
        }
    }

    /**
     * A merged audience answer (e.g. a resolved attendee-count conflict)
     * changes a fact the derived audience values depend on — recompute them
     * through the canonical calculator so segments, planning counts, and
     * total reach stay consistent with the resolution.
     */
    private void reconcileAudienceNode(JsonNode root, Set<String> mergedFields) {
        JsonNode audienceNode = root.get("audience");
        if (audienceNode == null || !audienceNode.isObject())
            return;
        try {
            CorporateEventNormalization.Audience audience = objectMapper.treeToValue(
                    audienceNode,
                    CorporateEventNormalization.Audience.class);
            CorporateEventNormalization.Audience reconciled = audienceDerivationCalculator.reconcileAfterEdit(audience,
                    mergedFields);
            ((ObjectNode) audienceNode).setAll(
                    (ObjectNode) objectMapper.valueToTree(reconciled));
        } catch (Exception exception) {
            log.warn("Failed to reconcile audience derivations after answer merge: {}",
                    exception.getMessage());
        }
    }

    private JsonNode parseAnswerJsonSafely(String answerJson) {
        if (answerJson == null || answerJson.isBlank())
            return null;
        try {
            JsonNode node = objectMapper.readTree(answerJson);
            if (node.has("value"))
                return node.get("value");
            if (node.has("answer"))
                return node.get("answer");
            return node;
        } catch (Exception e) {
            log.debug("Could not parse answer JSON: {}", e.getMessage());
            return null;
        }
    }

    private boolean isValidFieldPath(String fieldPath) {
        if (fieldPath == null || fieldPath.isBlank())
            return false;
        String topLevel = fieldPath.contains(".")
                ? fieldPath.substring(0, fieldPath.indexOf('.'))
                : fieldPath;
        return SAFE_FIELD_PATHS.contains(topLevel);
    }

    private String normalizationFieldPath(String fieldPath) {
        if (fieldPath == null || fieldPath.isBlank())
            return null;
        return switch (fieldPath) {
            case "name" -> "eventIdentity.eventName";
            case "attendeeCount" -> "audience.onsitePlanningCount";
            case "planningBudget" -> "budget.total";
            case "startDate", "endDate" -> "eventIdentity.dates";
            case "venueName" -> "venueAndSpaces.venueName";
            case "venueAddress" -> "venueAndSpaces.venueAddress";
            case "description" -> "objectives.primaryObjective";
            case "corporateClient" -> "eventIdentity.hostOrganisation";
            case "timezone" -> "eventIdentity.timezone";
            case "planningCurrency" -> "budget.currency";
            case "planningDeadline" -> null;
            default -> fieldPath;
        };
    }

    private boolean isSubstantiveAndNotFalse(String answerJson) {
        if (answerJson == null || answerJson.isBlank())
            return false;
        try {
            JsonNode node = objectMapper.readTree(answerJson);
            JsonNode value = node.has("value") ? node.get("value") : node;
            if (value.isBoolean() && !value.asBoolean())
                return true;
            if (value.isNull())
                return false;
            if (value.isString() && value.asString().isBlank())
                return false;
            if (value.isArray() && value.isEmpty())
                return false;
            if (value.isObject() && value.isEmpty())
                return false;
            return true;
        } catch (Exception e) {
            return true;
        }
    }

    private void applyAnswerToNode(JsonNode root, String fieldPath, JsonNode answer) {
        String[] segments = fieldPath.split("\\.");
        JsonNode current = root;

        for (int i = 0; i < segments.length - 1; i++) {
            String segment = segments[i];
            JsonNode child = current.get(segment);
            if (child == null || child.isNull()) {
                if (current instanceof ObjectNode objectNode) {
                    objectNode.set(segment, objectMapper.createObjectNode());
                    child = objectNode.get(segment);
                } else {
                    return;
                }
            }
            current = child;
        }

        String leaf = segments[segments.length - 1];
        if (current instanceof ObjectNode objectNode) {
            JsonNode existing = objectNode.get(leaf);
            if (existing != null && existing.isObject() && answer.isString()) {
                try {
                    JsonNode parsed = objectMapper.readTree(answer.asString());
                    if (parsed.isObject()) {
                        objectNode.set(leaf, parsed);
                        return;
                    }
                } catch (Exception ignored) {
                    // Invalid structured answers are rejected at the resolution boundary.
                }
            }
            if (existing != null && existing.isArray() && answer.isString()) {
                ArrayNode dates = objectMapper.createArrayNode();
                String text = answer.asString().strip();
                if (text.startsWith("[")) {
                    try {
                        JsonNode parsed = objectMapper.readTree(text);
                        if (parsed.isArray()) {
                            objectNode.set(leaf, parsed);
                            return;
                        }
                    } catch (Exception ignored) {
                        // A planner can enter one value per line instead.
                    }
                }
                for (String line : text.split("\\R")) {
                    if (!line.isBlank()) dates.add(line.strip());
                }
                objectNode.set(leaf, dates);
            } else if (answer.isNumber() && answer.canConvertToInt()) {
                objectNode.put(leaf, answer.asInt());
            } else if (answer.isNumber()) {
                objectNode.put(leaf, answer.asDouble());
            } else if (answer.isBoolean()) {
                objectNode.put(leaf, answer.asBoolean());
            } else if (answer.isString()) {
                objectNode.put(leaf, answer.asString());
            } else if (answer.isArray()) {
                objectNode.set(leaf, answer);
            } else {
                objectNode.set(leaf, answer);
            }
        }
    }

    private void removeContradiction(JsonNode root, String resolution) {
        if (resolution == null || resolution.isBlank())
            return;
        JsonNode contradictionsNode = root.get("contradictions");
        if (!(contradictionsNode instanceof ArrayNode contradictions))
            return;

        ArrayNode retained = objectMapper.createArrayNode();
        for (JsonNode item : contradictions) {
            JsonNode existing = item.get("resolution");
            if (existing == null || !resolution.equals(existing.asString())) {
                retained.add(item);
            }
        }
        if (root instanceof ObjectNode objectNode) {
            objectNode.set("contradictions", retained);
        }
    }
}
