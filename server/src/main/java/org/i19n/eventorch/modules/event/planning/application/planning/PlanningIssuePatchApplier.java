package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class PlanningIssuePatchApplier {

    private final ApplicationTime applicationTime;

    private final CorporateEventPlanRepository planRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final RiskItemRepository riskItemRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public PlanPatch.PatchStatus apply(PlanPatch patch) {
        try {
            return switch (patch.getOperation()) {
                case UPDATE_SERVICE, MARK_NOT_APPLICABLE -> applyServicePatch(patch);
                case UPDATE_RISK -> applyRiskPatch(patch);
                default -> fail(patch, "Patch operation is not supported for automatic application.");
            };
        } catch (Exception exception) {
            log.warn("Failed to apply plan patch {} ({}).", patch.getId(), exception.getClass().getSimpleName());
            patch.setFailureReason(exception.getMessage());
            return PlanPatch.PatchStatus.FAILED;
        }
    }

    private PlanPatch.PatchStatus applyServicePatch(PlanPatch patch) {
        if (!"SERVICE".equalsIgnoreCase(patch.getTargetType())) {
            return fail(patch, "Service patch target type must be SERVICE.");
        }

        CorporateEventPlan plan = findPlan(patch.getEventId());
        ServiceRequirement service = findService(plan.getId(), patch.getTargetId());
        JsonNode changes = readChanges(patch);

        if (patch.getOperation() == PlanPatch.PatchOperation.MARK_NOT_APPLICABLE
                || booleanValue(changes.get("notApplicable"))) {
            service.setStatus(ServiceRequirementStatus.NOT_APPLICABLE);
        }

        if (booleanValue(changes.get("required"))) {
            service.setStatus(ServiceRequirementStatus.REQUIRED);
        }

        if (changes.has("status")) {
            parseServiceStatus(changes.get("status").asString()).ifPresent(service::setStatus);
        }

        if (changes.has("description")) {
            service.setDescription(changes.get("description").asString());
        }

        if (changes.has("scope") || changes.has("known")) {
            service.setScopeJson(mergeScope(service.getScopeJson(), changes));
        }

        if (changes.has("requirements")) {
            service.setRequirementsJson(writeJson(changes.get("requirements")));
        }

        if (changes.has("deliverables")) {
            service.setDeliverablesJson(writeJson(changes.get("deliverables")));
        }

        service.setUpdatedAt(applicationTime.now());
        serviceRequirementRepository.save(service);
        patch.setFailureReason(null);
        return PlanPatch.PatchStatus.APPLIED;
    }

    private PlanPatch.PatchStatus applyRiskPatch(PlanPatch patch) {
        if (!"RISK".equalsIgnoreCase(patch.getTargetType())) {
            return fail(patch, "Risk patch target type must be RISK.");
        }

        CorporateEventPlan plan = findPlan(patch.getEventId());
        RiskItem risk = findRisk(plan.getId(), patch.getTargetId());
        JsonNode changes = readChanges(patch);

        if (changes.has("mitigation")) {
            risk.setMitigation(changes.get("mitigation").asString());
        } else {
            return fail(patch, "Risk patch does not contain a mitigation update.");
        }

        risk.setUpdatedAt(applicationTime.now());
        riskItemRepository.save(risk);
        patch.setFailureReason(null);
        return PlanPatch.PatchStatus.APPLIED;
    }

    private CorporateEventPlan findPlan(UUID eventId) {
        return planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)
                .orElseThrow(() -> new IllegalArgumentException("Planning plan not found for event: " + eventId));
    }

    private ServiceRequirement findService(UUID planId, String targetId) {
        if (targetId == null || targetId.isBlank() || "event".equalsIgnoreCase(targetId)) {
            throw new IllegalArgumentException("Patch does not target a concrete service requirement.");
        }

        UUID uuid = parseUuid(targetId);
        if (uuid != null) {
            return serviceRequirementRepository.findById(uuid)
                    .filter(service -> service.getPlanId().equals(planId))
                    .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + targetId));
        }

        return serviceRequirementRepository.findByPlanIdOrderByCategoryAscServiceNameAsc(planId)
                .stream()
                .filter(service -> targetId.equalsIgnoreCase(service.getServiceCode())
                        || targetId.equalsIgnoreCase(service.getServiceName()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + targetId));
    }

    private RiskItem findRisk(UUID planId, String targetId) {
        if (targetId == null || targetId.isBlank() || "event".equalsIgnoreCase(targetId)) {
            throw new IllegalArgumentException("Patch does not target a concrete risk item.");
        }

        UUID uuid = parseUuid(targetId);
        if (uuid != null) {
            return riskItemRepository.findById(uuid)
                    .filter(risk -> risk.getPlanId().equals(planId))
                    .orElseThrow(() -> new IllegalArgumentException("Risk item not found: " + targetId));
        }

        return riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId)
                .stream()
                .filter(risk -> targetId.equalsIgnoreCase(risk.getRiskCode()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Risk item not found: " + targetId));
    }

    private JsonNode readChanges(PlanPatch patch) {
        try {
            return objectMapper.readTree(patch.getPatchJson());
        } catch (Exception exception) {
            throw new IllegalArgumentException("Patch JSON is invalid.", exception);
        }
    }

    private String mergeScope(String currentScopeJson, JsonNode changes) {
        Map<String, List<String>> scope = defaultScope();
        JsonNode currentScope = null;
        if (currentScopeJson != null && !currentScopeJson.isBlank()) {
            try {
                currentScope = objectMapper.readTree(currentScopeJson);
            } catch (Exception ignored) {
                currentScope = null;
            }
        }

        if (currentScope != null && currentScope.isObject()) {
            mergeScopeArray(scope, "known", currentScope.get("known"));
            mergeScopeArray(scope, "unknown", currentScope.get("unknown"));
            mergeScopeArray(scope, "excluded", currentScope.get("excluded"));
            mergeScopeArray(scope, "openQuestions", currentScope.get("openQuestions"));
        }

        JsonNode patchScope = changes.get("scope");
        if (patchScope != null) {
            if (patchScope.isArray()) {
                mergeScopeArray(scope, "known", patchScope);
            } else if (patchScope.isObject()) {
                mergeScopeArray(scope, "known", patchScope.get("known"));
                mergeScopeArray(scope, "unknown", patchScope.get("unknown"));
                mergeScopeArray(scope, "excluded", patchScope.get("excluded"));
                mergeScopeArray(scope, "openQuestions", patchScope.get("openQuestions"));
            }
        }

        mergeScopeArray(scope, "known", changes.get("known"));
        return writeJson(scope);
    }

    private Map<String, List<String>> defaultScope() {
        Map<String, List<String>> scope = new LinkedHashMap<>();
        scope.put("known", new ArrayList<>());
        scope.put("unknown", new ArrayList<>());
        scope.put("excluded", new ArrayList<>());
        scope.put("openQuestions", new ArrayList<>());
        return scope;
    }

    private void mergeScopeArray(Map<String, List<String>> scope, String key, JsonNode values) {
        if (values == null || !values.isArray())
            return;
        List<String> target = scope.get(key);
        for (JsonNode value : values) {
            String text = value.asString();
            if (text != null && !text.isBlank() && !target.contains(text)) {
                target.add(text);
            }
        }
    }

    private java.util.Optional<ServiceRequirementStatus> parseServiceStatus(String value) {
        try {
            return java.util.Optional.of(ServiceRequirementStatus.valueOf(value.trim().toUpperCase()));
        } catch (Exception exception) {
            return java.util.Optional.empty();
        }
    }

    private boolean booleanValue(JsonNode node) {
        return node != null && node.isBoolean() && node.asBoolean();
    }

    private UUID parseUuid(String value) {
        try {
            return UUID.fromString(value);
        } catch (Exception exception) {
            return null;
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Unable to serialize patch data.", exception);
        }
    }

    private PlanPatch.PatchStatus fail(PlanPatch patch, String reason) {
        patch.setFailureReason(reason);
        return PlanPatch.PatchStatus.FAILED;
    }
}
