package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.OpenItemServiceConversionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.OpenItemServiceConversionResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OpenItemRiskConversionService {

    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final RiskItemRepository riskItemRepository;
    private final OpenItemServiceConversionRepository conversionRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public OpenItemServiceConversionResponse convert(
        UUID planId,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId,
        ConvertOpenItemToRiskRequest request,
        UUID organizationId,
        UUID convertedBy
    ) {
        CorporateEventPlan plan = requireOwnedPlan(planId, organizationId);

        conversionRepository.findByPlanIdAndSourceTypeAndSourceId(planId, sourceType, sourceId)
            .ifPresent(existing -> {
                throw new IllegalArgumentException("This open item has already been converted.");
            });

        String sourceAnswer = loadSourceAnswer(plan, sourceType, sourceId);
        String description = normalizeDescription(request.riskDescription(), sourceAnswer);

        RiskItem risk = new RiskItem();
        risk.setId(UUID.randomUUID());
        risk.setPlanId(planId);
        risk.setRisk(description);
        risk.setLikelihood(parsePriority(request.likelihood()));
        risk.setImpact(parsePriority(request.impact()));
        risk.setMitigation(request.mitigation() != null && !request.mitigation().isBlank()
            ? request.mitigation().trim() : null);
        risk.setLinkedServiceIdsJson(serializeLinkedServiceIds(request.linkedServiceIds()));
        risk.setPhase("PLANNING");
        risk = riskItemRepository.save(risk);

        OpenItemServiceConversion conversion = new OpenItemServiceConversion();
        conversion.setPlanId(planId);
        conversion.setSourceType(sourceType);
        conversion.setSourceId(sourceId);
        conversion.setSourceAnswer(sourceAnswer);
        conversion.setTargetType(OpenItemServiceConversion.TargetType.RISK);
        conversion.setRiskItemId(risk.getId());
        conversion.setConvertedBy(convertedBy);
        conversion = conversionRepository.save(conversion);

        return OpenItemServiceConversionResponse.fromRisk(conversion, risk);
    }

    private CorporateEventPlan requireOwnedPlan(UUID planId, UUID organizationId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Plan does not belong to this organization."));
        return plan;
    }

    private String loadSourceAnswer(
        CorporateEventPlan plan,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId
    ) {
        return switch (sourceType) {
            case PLANNING_ISSUE -> {
                PlanningIssue issue = planningIssueRepository.findById(sourceId)
                    .orElseThrow(() -> new IllegalArgumentException(
                        "Planning issue not found: " + sourceId));
                if (!issue.getEventId().equals(plan.getEventId())) {
                    throw new IllegalArgumentException(
                        "Planning issue does not belong to this plan.");
                }
                if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.RESOLVED) {
                    throw new IllegalArgumentException(
                        "Planning issue must be resolved before conversion.");
                }
                yield answerText(issue.getAnswerJson());
            }
            case MISSING_FIELD -> {
                MissingField field = missingFieldRepository.findById(sourceId)
                    .orElseThrow(() -> new IllegalArgumentException(
                        "Missing field not found: " + sourceId));
                if (!field.getPlanId().equals(plan.getId())) {
                    throw new IllegalArgumentException(
                        "Missing field does not belong to this plan.");
                }
                if (field.getStatus() != MissingField.MissingFieldStatus.RESOLVED) {
                    throw new IllegalArgumentException(
                        "Missing field must be resolved before conversion.");
                }
                yield field.getResolvedValue() != null ? field.getResolvedValue() : "";
            }
        };
    }

    private String answerText(String answerJson) {
        if (answerJson == null || answerJson.isBlank()) {
            throw new IllegalArgumentException("Resolved open item has no answer.");
        }
        try {
            JsonNode answer = objectMapper.readTree(answerJson);
            JsonNode value = answer != null ? answer.get("value") : null;
            if (value != null && !value.isNull()) {
                return value.isTextual() ? value.asText() : value.toString();
            }
            return answer != null ? answer.toString() : answerJson;
        } catch (Exception exception) {
            return answerJson;
        }
    }

    private String normalizeDescription(String requested, String fallback) {
        String value = requested != null && !requested.isBlank() ? requested : fallback;
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Risk description is required.");
        }
        return value.trim();
    }

    private Priority parsePriority(String raw) {
        if (raw == null || raw.isBlank()) return Priority.MEDIUM;
        try {
            return Priority.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ignored) {
            return Priority.MEDIUM;
        }
    }

    private String serializeLinkedServiceIds(List<String> ids) {
        if (ids == null || ids.isEmpty()) return null;
        try {
            ArrayNode array = objectMapper.createArrayNode();
            ids.stream().filter(id -> id != null && !id.isBlank()).forEach(array::add);
            return array.isEmpty() ? null : objectMapper.writeValueAsString(array);
        } catch (Exception ignored) {
            return null;
        }
    }
}
