package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.EventProjectionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanPatchRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueResolutionService {

    private final PlanningIssueRepository issueRepository;
    private final PlanPatchRepository patchRepository;
    private final AnswerSchemaValidator answerValidator;
    private final PlanningIssuePatchGenerator patchGenerator;
    private final PlanningIssuePatchApplier patchApplier;
    private final PlanningIssueAnswerSchemaFactory answerSchemaFactory;
    private final EventRepository eventRepository;
    private final List<ResolutionHandler> resolutionHandlers;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public List<PlanningIssueResponse> getIssues(UUID eventId) {
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .map(this::ensureSchema)
            .map(PlanningIssueResponse::from)
            .toList();
    }

    @Transactional
    public List<PlanningIssueResponse> getOpenIssues(UUID eventId) {
        return issueRepository.findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(
            eventId, PlanningIssue.PlanningIssueStatus.OPEN).stream()
            .map(this::ensureSchema)
            .map(PlanningIssueResponse::from)
            .toList();
    }

    public long getOpenIssueCount(UUID eventId) {
        return issueRepository.countByEventIdAndStatus(eventId, PlanningIssue.PlanningIssueStatus.OPEN);
    }

    @Transactional
    public ResolutionResult resolveIssue(UUID eventId, UUID issueId, Map<String, Object> answer, String resolvedBy) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));

        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.OPEN
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.REOPENED
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.ESCALATED) {
            throw new IllegalArgumentException("Issue is not in a resolvable state. Current status: " + issue.getStatus());
        }

        ensureSchema(issue);
        List<String> errors = answerValidator.validate(issue.getAnswerSchemaJson(), answer);
        if (!errors.isEmpty()) {
            throw new IllegalArgumentException("Validation failed: " + String.join("; ", errors));
        }

        List<PlanPatch> patches = new ArrayList<>();
        ResolutionHandler.ResolutionExecutionResult handlerResult = null;

        for (ResolutionHandler handler : resolutionHandlers) {
            if (handler.supports(issue)) {
                Event event = eventRepository.findById(eventId).orElse(null);
                if (event != null) {
                    Object rawValue = answer.containsKey("value")
                        ? answer.get("value")
                        : answer.get("details");
                    handlerResult = handler.resolve(event, issue,
                        new ResolutionHandler.ResolutionAnswer(rawValue));
                    if (!handlerResult.updatedFields().isEmpty()) {
                        eventRepository.save(event);
                        log.debug("ResolutionHandler updated event {}: {}", eventId,
                            handlerResult.updatedFields());
                    }
                }
                break;
            }
        }

        if (handlerResult == null || handlerResult.updatedFields().isEmpty()) {
            patches = patchGenerator.generatePatches(
                eventId,
                issueId,
                issue.getResolutionStrategy(),
                toPatchAnswer(answer),
                issue.getAffectedObjectsJson()
            );
        }

        boolean allApplied = true;
        for (PlanPatch patch : patches) {
            PlanPatch.PatchStatus status = patchApplier.apply(patch);
            patch.setStatus(status);
            if (status == PlanPatch.PatchStatus.APPLIED) {
                patch.setAppliedAt(Instant.now());
            } else {
                allApplied = false;
            }
            patchRepository.save(patch);
        }

        boolean isClientResponse = resolvedBy != null && resolvedBy.startsWith("client:");
        boolean isBriefClarification =
            issue.getSource() == PlanningIssue.PlanningIssueSource.SYSTEM_RULE;
        issue.setAnswerJson(writeJson(answer));
        issue.setAppliedPatchesJson(writeJson(patches.stream().map(PlanPatch::getId).toList()));
        issue.setStatus(allApplied || isClientResponse || isBriefClarification
            ? PlanningIssue.PlanningIssueStatus.RESOLVED
            : PlanningIssue.PlanningIssueStatus.ESCALATED);
        issue.setResolvedBy(resolvedBy);
        if (allApplied || isClientResponse || isBriefClarification) {
            issue.setResolvedAt(Instant.now());
        }
        issueRepository.save(issue);

        return new ResolutionResult(
            PlanningIssueResponse.from(issue),
            patches,
            getOpenIssueCount(eventId),
            allApplied
                ? "Planning issue resolved and plan updated."
                : "Planning issue answer recorded, but one or more plan updates require manual review."
        );
    }

    @Transactional
    public PlanningIssueResponse dismissIssue(UUID eventId, UUID issueId) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        issue.setStatus(PlanningIssue.PlanningIssueStatus.DISMISSED);
        issue.setResolvedAt(Instant.now());
        issueRepository.save(issue);
        return PlanningIssueResponse.from(issue);
    }

    @Transactional
    public PlanningIssueResponse reopenIssue(UUID eventId, UUID issueId) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        issue.setStatus(PlanningIssue.PlanningIssueStatus.REOPENED);
        issue.setResolvedAt(null);
        issue.setResolvedBy(null);
        issueRepository.save(issue);
        return PlanningIssueResponse.from(issue);
    }

    private PlanningIssue ensureSchema(PlanningIssue issue) {
        if (answerSchemaFactory.applyTo(issue)) {
            issueRepository.save(issue);
        }
        return issue;
    }

    private Map<String, Object> toPatchAnswer(Map<String, Object> answer) {
        if (answer.containsKey("required")) return answer;
        Object value = answer.get("value");
        if (value instanceof Boolean required) {
            return Map.of("required", required, "details", required ? "Required" : "Not required");
        }
        return Map.of("required", true, "details", value == null ? "" : value);
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            log.warn("Failed to serialize resolution data: {}", e.getMessage());
            return "{}";
        }
    }

    public record ResolutionResult(
        PlanningIssueResponse issue,
        List<PlanPatch> appliedPatches,
        long remainingOpenIssues,
        String message
    ) {}

}
