package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.extraction.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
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
import org.i19n.eventorch.modules.event.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToServiceRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.OpenItemServiceConversionResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OpenItemServiceConversionService {

    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final OpenItemServiceConversionRepository conversionRepository;
    private final RiskItemRepository riskItemRepository;
    private final CorporatePlanGenerationService planGenerationService;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional(readOnly = true)
    public List<OpenItemServiceConversionResponse> list(
        UUID planId,
        UUID organizationId
    ) {
        requireOwnedPlan(planId, organizationId);
        return conversionRepository.findAllByPlanIdOrderByCreatedAtDesc(planId).stream()
            .map(conversion -> {
                if (conversion.getTargetType() == OpenItemServiceConversion.TargetType.RISK) {
                    var risk = riskItemRepository.findById(conversion.getRiskItemId())
                        .orElseThrow(() -> new IllegalStateException(
                            "Converted risk item no longer exists."));
                    return OpenItemServiceConversionResponse.fromRisk(conversion, risk);
                }
                ServiceRequirement service = serviceRequirementRepository
                    .findById(conversion.getServiceRequirementId())
                    .orElseThrow(() -> new IllegalStateException(
                        "Converted service requirement no longer exists."));
                return OpenItemServiceConversionResponse.from(conversion, service);
            })
            .toList();
    }

    @Transactional
    public OpenItemServiceConversionResponse convert(
        UUID planId,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId,
        ConvertOpenItemToServiceRequest request,
        UUID organizationId,
        UUID convertedBy
    ) {
        CorporateEventPlan plan = requireOwnedPlan(planId, organizationId);

        conversionRepository.findByPlanIdAndSourceTypeAndSourceId(planId, sourceType, sourceId)
            .ifPresent(existing -> {
                throw new IllegalArgumentException("This open item has already been converted to a service requirement.");
            });

        SourceSnapshot source = loadSource(plan, sourceType, sourceId);
        String requirementText = normalizeRequirementText(request.requirementText(), source.answer());
        ServiceRequirement service = switch (requiredMode(request)) {
            case EXISTING_SERVICE -> appendToExistingService(planId, request.targetServiceId(), requirementText, sourceType);
            case NEW_SERVICE -> createService(planId, request, requirementText, sourceType);
        };

        OpenItemServiceConversion conversion = new OpenItemServiceConversion();
        conversion.setPlanId(planId);
        conversion.setSourceType(sourceType);
        conversion.setSourceId(sourceId);
        conversion.setSourceQuestion(source.question());
        conversion.setSourceAnswer(source.answer());
        conversion.setConversionMode(request.mode());
        conversion.setServiceRequirementId(service.getId());
        conversion.setConvertedBy(convertedBy);
        conversion = conversionRepository.save(conversion);

        return OpenItemServiceConversionResponse.from(conversion, service);
    }

    private CorporateEventPlan requireOwnedPlan(UUID planId, UUID organizationId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        eventRepository.findByIdAndOrganizationId(plan.getEventId(), organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Plan does not belong to this organization."));
        return plan;
    }

    private SourceSnapshot loadSource(
        CorporateEventPlan plan,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId
    ) {
        return switch (sourceType) {
            case PLANNING_ISSUE -> {
                PlanningIssue issue = planningIssueRepository.findById(sourceId)
                    .orElseThrow(() -> new IllegalArgumentException("Planning issue not found: " + sourceId));
                if (!issue.getEventId().equals(plan.getEventId())) {
                    throw new IllegalArgumentException("Planning issue does not belong to this plan.");
                }
                if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.RESOLVED) {
                    throw new IllegalArgumentException("Planning issue must be resolved before conversion.");
                }
                yield new SourceSnapshot(issue.getQuestion(), answerText(issue.getAnswerJson()));
            }
            case MISSING_FIELD -> {
                MissingField field = missingFieldRepository.findById(sourceId)
                    .orElseThrow(() -> new IllegalArgumentException("Missing field not found: " + sourceId));
                if (!field.getPlanId().equals(plan.getId())) {
                    throw new IllegalArgumentException("Missing field does not belong to this plan.");
                }
                if (field.getStatus() != MissingField.MissingFieldStatus.RESOLVED) {
                    throw new IllegalArgumentException("Missing field must be resolved before conversion.");
                }
                yield new SourceSnapshot(field.getQuestion(), normalizeRequirementText(null, field.getResolvedValue()));
            }
        };
    }

    private OpenItemServiceConversion.ConversionMode requiredMode(
        ConvertOpenItemToServiceRequest request
    ) {
        if (request.mode() == null) {
            throw new IllegalArgumentException("Conversion mode is required.");
        }
        return request.mode();
    }

    private ServiceRequirement appendToExistingService(
        UUID planId,
        UUID targetServiceId,
        String requirementText,
        OpenItemServiceConversion.SourceType sourceType
    ) {
        if (targetServiceId == null) {
            throw new IllegalArgumentException("Target service is required.");
        }
        ServiceRequirement service = serviceRequirementRepository.findById(targetServiceId)
            .filter(candidate -> candidate.getPlanId().equals(planId) && candidate.isActive())
            .orElseThrow(() -> new IllegalArgumentException("Target service does not belong to this plan."));
        appendRequirement(service, requirementText, sourceType);
        return serviceRequirementRepository.save(service);
    }

    private ServiceRequirement createService(
        UUID planId,
        ConvertOpenItemToServiceRequest request,
        String requirementText,
        OpenItemServiceConversion.SourceType sourceType
    ) {
        if (request.serviceName() == null || request.serviceName().isBlank()) {
            throw new IllegalArgumentException("Service name is required.");
        }
        ServiceRequirement service = planGenerationService.createServiceRequirement(
            planId,
            request.serviceName().trim(),
            request.workstreamId(),
            request.priority() != null ? request.priority() : Priority.MEDIUM,
            request.category(),
            request.timing() != null ? request.timing() : ServiceTiming.PRE_EVENT,
            request.description(),
            request.ownerRole()
        );
        appendRequirement(service, requirementText, sourceType);
        return serviceRequirementRepository.save(service);
    }

    private void appendRequirement(
        ServiceRequirement service,
        String requirementText,
        OpenItemServiceConversion.SourceType sourceType
    ) {
        ArrayNode requirements = readRequirements(service.getRequirementsJson());
        ObjectNode requirement = objectMapper.createObjectNode();
        requirement.put("id", UUID.randomUUID().toString());
        requirement.put("type", "OPEN_ITEM");
        requirement.put("description", requirementText);
        requirement.put("source", sourceType.name());
        requirement.put("priority", service.getPriority().name());
        requirement.put("needsHumanReview", true);
        requirements.add(requirement);
        service.setRequirementsJson(writeJson(requirements));
    }

    private ArrayNode readRequirements(String json) {
        if (json == null || json.isBlank()) {
            return objectMapper.createArrayNode();
        }
        try {
            JsonNode parsed = objectMapper.readTree(json);
            return parsed != null && parsed.isArray()
                ? (ArrayNode) parsed.deepCopy()
                : objectMapper.createArrayNode();
        } catch (Exception exception) {
            throw new IllegalArgumentException("Existing service requirements are invalid.", exception);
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

    private String normalizeRequirementText(String requested, String fallback) {
        String value = requested != null && !requested.isBlank() ? requested : fallback;
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Requirement text is required.");
        }
        return value.trim();
    }

    private String writeJson(JsonNode value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalArgumentException("Unable to serialize service requirements.", exception);
        }
    }

    private record SourceSnapshot(String question, String answer) {}
}
