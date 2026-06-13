package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.HashMap;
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
        "programme", "budget", "communications", "registration",
        "accessibilityAndInclusion", "catering", "accommodation",
        "transportAndLogistics", "avProductionAndTechnology",
        "brandingAndSignage", "sustainability", "complianceAndGovernance",
        "services", "stakeholders", "assumptions", "missingFields",
        "contradictions", "overallConfidence"
    );

    private final PlanningIssueRepository issueRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional(readOnly = true)
    public CorporateEventNormalization mergeResolvedAnswers(
        UUID eventId,
        CorporateEventNormalization normalization
    ) {
        if (normalization == null) return CorporateEventNormalization.empty();

        List<PlanningIssue> resolvedIssues = issueRepository
            .findByEventIdAndSourceAndStatus(
                eventId,
                PlanningIssue.PlanningIssueSource.SYSTEM_RULE,
                PlanningIssue.PlanningIssueStatus.RESOLVED
            );

        if (resolvedIssues.isEmpty()) return normalization;

        List<CorporateEventNormalization.ClarificationQuestionItem> questions =
            normalization.clarificationQuestions() != null
                ? new ArrayList<>(normalization.clarificationQuestions())
                : new ArrayList<>();

        JsonNode root = objectMapper.valueToTree(normalization);

        Map<String, PlanningIssue> resolvedByQuestion = resolvedIssues.stream()
            .filter(issue -> issue.getQuestion() != null)
            .collect(Collectors.toMap(
                PlanningIssue::getQuestion,
                issue -> issue,
                (existing, _replacement) -> existing
            ));

        Iterator<CorporateEventNormalization.ClarificationQuestionItem> iterator =
            questions.iterator();
        while (iterator.hasNext()) {
            CorporateEventNormalization.ClarificationQuestionItem item = iterator.next();
            String question = item.question();
            if (question == null) continue;

            PlanningIssue resolved = resolvedByQuestion.get(question);
            if (resolved == null) continue;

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
            iterator.remove();
            log.debug("Merged answer for issue {} at path {}", resolved.getId(), fieldPath);
        }

        try {
            return objectMapper.treeToValue(root, CorporateEventNormalization.class);
        } catch (Exception e) {
            log.error("Failed to produce merged normalization: {}. Returning unmerged.", e.getMessage());
            return normalization;
        }
    }

    private JsonNode parseAnswerJsonSafely(String answerJson) {
        if (answerJson == null || answerJson.isBlank()) return null;
        try {
            JsonNode node = objectMapper.readTree(answerJson);
            if (node.has("value")) return node.get("value");
            if (node.has("answer")) return node.get("answer");
            return node;
        } catch (Exception e) {
            log.debug("Could not parse answer JSON: {}", e.getMessage());
            return null;
        }
    }

    private boolean isValidFieldPath(String fieldPath) {
        if (fieldPath == null || fieldPath.isBlank()) return false;
        String topLevel = fieldPath.contains(".")
            ? fieldPath.substring(0, fieldPath.indexOf('.'))
            : fieldPath;
        return SAFE_FIELD_PATHS.contains(topLevel);
    }

    private boolean isSubstantiveAndNotFalse(String answerJson) {
        if (answerJson == null || answerJson.isBlank()) return false;
        try {
            JsonNode node = objectMapper.readTree(answerJson);
            JsonNode value = node.has("value") ? node.get("value") : node;
            if (value.isBoolean() && !value.asBoolean()) return true;
            if (value.isNull()) return false;
            if (value.isTextual() && value.asText().isBlank()) return false;
            if (value.isArray() && value.isEmpty()) return false;
            if (value.isObject() && value.isEmpty()) return false;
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
            if (answer.isNumber() && answer.canConvertToInt()) {
                objectNode.put(leaf, answer.asInt());
            } else if (answer.isNumber()) {
                objectNode.put(leaf, answer.asDouble());
            } else if (answer.isBoolean()) {
                objectNode.put(leaf, answer.asBoolean());
            } else if (answer.isTextual()) {
                objectNode.put(leaf, answer.asText());
            } else if (answer.isArray()) {
                objectNode.set(leaf, answer);
            } else {
                objectNode.set(leaf, answer);
            }
        }
    }
}
