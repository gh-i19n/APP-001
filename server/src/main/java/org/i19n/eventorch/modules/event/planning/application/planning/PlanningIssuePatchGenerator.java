package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@Slf4j
public class PlanningIssuePatchGenerator {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private static final Map<String, PatchStrategy> STRATEGIES = new LinkedHashMap<>();

    public PlanningIssuePatchGenerator() {
        STRATEGIES.put("PATCH_PLAN_REQUIREMENTS", this::patchPlanRequirements);
        STRATEGIES.put("UPDATE_SERVICE_SCOPE", this::updateServiceScope);
        STRATEGIES.put("UPDATE_RISK_MITIGATION", this::updateRiskMitigation);
        STRATEGIES.put("ADD_PROGRAMME_ACTIVITY", this::addProgrammeActivity);
        STRATEGIES.put("MARK_NOT_APPLICABLE", this::markNotApplicable);
    }

    public List<PlanPatch> generatePatches(
            UUID eventId, UUID issueId, String resolutionStrategy,
            Map<String, Object> answer, String affectedObjectsJson) {
        PatchStrategy strategy = STRATEGIES.getOrDefault(resolutionStrategy, this::patchPlanRequirements);
        return strategy.generate(eventId, issueId, answer, affectedObjectsJson);
    }

    private List<PlanPatch> patchPlanRequirements(UUID eventId, UUID issueId, Map<String, Object> answer,
            String affectedObjectsJson) {
        List<PlanPatch> patches = new ArrayList<>();
        boolean required = answer.get("required") instanceof Boolean b && b;
        List<String> affected = parseAffectedServiceIds(affectedObjectsJson);

        if (required) {
            for (String serviceId : affected) {
                patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.UPDATE_SERVICE, "SERVICE", serviceId,
                        Map.of("required", true, "scope", List.of(answer.getOrDefault("details", "Service required")),
                                "status", "REQUIRED")));
            }
            patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.ADD_ACTIVITY, "SERVICE",
                    affected.isEmpty() ? "event" : affected.get(0),
                    Map.of("title", "Confirm and coordinate requirements", "ownerRole", "Event Coordinator", "status",
                            "NOT_STARTED")));
        } else {
            patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.MARK_NOT_APPLICABLE, "SERVICE",
                    affected.isEmpty() ? "event" : affected.get(0),
                    Map.of("notApplicable", true)));
        }
        return patches;
    }

    private List<PlanPatch> updateServiceScope(UUID eventId, UUID issueId, Map<String, Object> answer,
            String affectedObjectsJson) {
        List<PlanPatch> patches = new ArrayList<>();
        List<String> affected = parseAffectedServiceIds(affectedObjectsJson);
        boolean required = answer.get("required") instanceof Boolean b && b;

        for (String serviceId : affected) {
            Map<String, Object> scope = new LinkedHashMap<>();
            scope.put("known", required ? List.of(answer.getOrDefault("details", "Scope updated")) : List.of());
            patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.UPDATE_SERVICE, "SERVICE", serviceId,
                    scope));
        }
        return patches;
    }

    private List<PlanPatch> updateRiskMitigation(UUID eventId, UUID issueId, Map<String, Object> answer,
            String affectedObjectsJson) {
        List<PlanPatch> patches = new ArrayList<>();
        List<String> affected = parseAffectedRiskIds(affectedObjectsJson);
        boolean required = answer.get("required") instanceof Boolean b && b;

        for (String riskId : affected) {
            patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.UPDATE_RISK, "RISK", riskId,
                    Map.of("mitigation", required
                            ? "Mitigation applied: " + answer.getOrDefault("details", "Requirements addressed")
                            : "Not applicable — requirement not needed")));
        }
        return patches;
    }

    private List<PlanPatch> addProgrammeActivity(UUID eventId, UUID issueId, Map<String, Object> answer,
            String affectedObjectsJson) {
        List<PlanPatch> patches = new ArrayList<>();
        boolean required = answer.get("required") instanceof Boolean b && b;

        if (required) {
            patches.add(createPatch(eventId, issueId, PlanPatch.PatchOperation.ADD_ACTIVITY, "PROGRAMME", "event",
                    Map.of("title", answer.getOrDefault("details", "New programme activity"), "ownerRole",
                            "Event Coordinator", "status", "NOT_STARTED")));
        }
        return patches;
    }

    private List<PlanPatch> markNotApplicable(UUID eventId, UUID issueId, Map<String, Object> answer,
            String affectedObjectsJson) {
        List<PlanPatch> patches = new ArrayList<>();
        List<String> affected = parseAffectedServiceIds(affectedObjectsJson);
        for (String serviceId : affected) {
            patches.add(
                    createPatch(eventId, issueId, PlanPatch.PatchOperation.MARK_NOT_APPLICABLE, "SERVICE", serviceId,
                            Map.of("notApplicable", true)));
        }
        return patches;
    }

    private PlanPatch createPatch(UUID eventId, UUID issueId, PlanPatch.PatchOperation op, String targetType,
            String targetId, Map<String, Object> changes) {
        PlanPatch patch = new PlanPatch();
        patch.setId(UUID.randomUUID());
        patch.setEventId(eventId);
        patch.setIssueId(issueId);
        patch.setOperation(op);
        patch.setTargetType(targetType);
        patch.setTargetId(targetId);
        try {
            patch.setPatchJson(objectMapper.writeValueAsString(changes));
        } catch (Exception e) {
            patch.setPatchJson("{}");
        }
        patch.setStatus(PlanPatch.PatchStatus.GENERATED);
        return patch;
    }

    private List<String> parseAffectedServiceIds(String affectedObjectsJson) {
        return parseAffectedIds(affectedObjectsJson, "SERVICE");
    }

    private List<String> parseAffectedRiskIds(String affectedObjectsJson) {
        return parseAffectedIds(affectedObjectsJson, "RISK");
    }

    private List<String> parseAffectedIds(String json, String type) {
        if (json == null || json.isBlank())
            return List.of();
        List<String> ids = new ArrayList<>();
        try {
            var arr = objectMapper.readTree(json);
            if (arr.isArray()) {
                for (var node : arr) {
                    if (node.has("type") && type.equals(node.get("type").asString()) && node.has("id")) {
                        ids.add(node.get("id").asString());
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Failed to parse affected objects JSON: {}", e.getMessage());
        }
        return ids;
    }

    @FunctionalInterface
    private interface PatchStrategy {
        List<PlanPatch> generate(UUID eventId, UUID issueId, Map<String, Object> answer, String affectedObjectsJson);
    }
}
