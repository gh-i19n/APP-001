package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.OpenItemServiceConversionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToConstraintRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.OpenItemServiceConversionResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OpenItemConstraintConversionService {

    private static final String DEFAULT_CONSTRAINT_TYPE = "OTHER";
    private static final String DEFAULT_SEVERITY = "MEDIUM";

    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final OpenItemServiceConversionRepository conversionRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public OpenItemServiceConversionResponse convert(
        UUID planId,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId,
        ConvertOpenItemToConstraintRequest request,
        UUID organizationId,
        UUID convertedBy
    ) {
        CorporateEventPlan plan = requireOwnedPlan(planId, organizationId);

        conversionRepository.findByPlanIdAndSourceTypeAndSourceId(planId, sourceType, sourceId)
            .ifPresent(existing -> {
                throw new IllegalArgumentException(
                    "This open item has already been converted.");
            });

        String sourceAnswer = loadSourceAnswer(plan, sourceType, sourceId);
        String description = normalizeDescription(request.constraintDescription(), sourceAnswer);

        if (request.targetServiceId() == null) {
            throw new IllegalArgumentException("Target service is required for constraint conversion.");
        }
        ServiceRequirement service = serviceRequirementRepository.findById(request.targetServiceId())
            .filter(candidate -> candidate.getPlanId().equals(planId) && candidate.isActive())
            .orElseThrow(() -> new IllegalArgumentException(
                "Target service does not belong to this plan."));

        UUID constraintEntryId = UUID.randomUUID();
        appendConstraint(service, constraintEntryId, description,
            normalizeType(request.constraintType()),
            normalizeSeverity(request.constraintSeverity()),
            sourceType);
        serviceRequirementRepository.save(service);

        OpenItemServiceConversion conversion = new OpenItemServiceConversion();
        conversion.setPlanId(planId);
        conversion.setSourceType(sourceType);
        conversion.setSourceId(sourceId);
        conversion.setSourceAnswer(sourceAnswer);
        conversion.setConversionMode(OpenItemServiceConversion.ConversionMode.EXISTING_SERVICE);
        conversion.setTargetType(OpenItemServiceConversion.TargetType.CONSTRAINT);
        conversion.setServiceRequirementId(service.getId());
        conversion.setConstraintEntryId(constraintEntryId);
        conversion.setConvertedBy(convertedBy);
        conversion = conversionRepository.save(conversion);

        return OpenItemServiceConversionResponse.from(conversion, service);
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

    private void appendConstraint(
        ServiceRequirement service,
        UUID constraintEntryId,
        String description,
        String type,
        String severity,
        OpenItemServiceConversion.SourceType sourceType
    ) {
        ArrayNode constraints = readConstraints(service.getConstraintsJson());
        ObjectNode entry = objectMapper.createObjectNode();
        entry.put("id", constraintEntryId.toString());
        entry.put("type", type);
        entry.put("description", description);
        entry.put("severity", severity);
        entry.put("source", sourceType.name());
        constraints.add(entry);
        service.setConstraintsJson(writeJson(constraints));
    }

    private ArrayNode readConstraints(String json) {
        if (json == null || json.isBlank()) {
            return objectMapper.createArrayNode();
        }
        try {
            JsonNode parsed = objectMapper.readTree(json);
            return parsed != null && parsed.isArray()
                ? (ArrayNode) parsed.deepCopy()
                : objectMapper.createArrayNode();
        } catch (Exception exception) {
            throw new IllegalArgumentException(
                "Existing service constraints are malformed.", exception);
        }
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
            throw new IllegalArgumentException("Constraint description is required.");
        }
        return value.trim();
    }

    private String normalizeType(String type) {
        if (type == null || type.isBlank()) return DEFAULT_CONSTRAINT_TYPE;
        return type.trim().toUpperCase();
    }

    private String normalizeSeverity(String severity) {
        if (severity == null || severity.isBlank()) return DEFAULT_SEVERITY;
        return severity.trim().toUpperCase();
    }

    private String writeJson(JsonNode value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException(
                "Unable to serialize service constraints.", exception);
        }
    }
}
