package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.EventPermissions;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.PlanPatchPort;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueResolutionService {

    private final PlanningIssuePort issueRepository;
    private final PlanPatchPort patchRepository;
    private final AnswerSchemaValidator answerValidator;
    private final PlanningIssuePatchGenerator patchGenerator;
    private final PlanningIssuePatchApplier patchApplier;
    private final PlanningIssueAnswerSchemaFactory answerSchemaFactory;
    private final EventCollaborationPort eventRepository;
    private final List<ResolutionHandler> resolutionHandlers;
    private final BriefUnderstandingService briefUnderstandingService;
    private final EventCollaborationService collaborationService;
    private final EventPermissions eventPermissions;
    private final ConceptBaselineService conceptBaselineService;
    private final ApplicationTime applicationTime;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public List<PlanningIssueResponse> getIssues(UUID eventId) {
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .map(this::ensureSchema)
            .map(this::toResponse)
            .toList();
    }

    @Transactional
    public List<PlanningIssueResponse> getOpenIssues(UUID eventId) {
        return issueRepository.findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(
            eventId, PlanningIssue.PlanningIssueStatus.OPEN).stream()
            .map(this::ensureSchema)
            .map(this::toResponse)
            .toList();
    }

    public long getOpenIssueCount(UUID eventId) {
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .filter(PlanningIssue::isUnsettled)
            .count();
    }

    @Transactional
    public ResolutionResult resolveIssue(UUID eventId, UUID issueId, Map<String, Object> answer, String resolvedBy) {
        return resolveIssue(eventId, issueId, answer, false, resolvedBy);
    }

    @Transactional
    public ResolutionResult resolveIssue(
        UUID eventId,
        UUID issueId,
        Map<String, Object> answer,
        boolean applyToEventDetails,
        String resolvedBy
    ) {
        PlanningIssue issue = issueRepository.findIssueById(issueId)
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
        if (issue.isBriefVersionContradiction() && issue.getProposedValue() != null) {
            validateStructuredBriefAnswer(issue, answer);
        }

        List<PlanPatch> patches = new ArrayList<>();
        ResolutionHandler.ResolutionExecutionResult handlerResult = null;
        boolean governanceActor = eventPermissions.canEventAction(
            eventId.toString(), "EDIT_CONCEPT");
        if (governanceActor) {
            conceptBaselineService.requireEditableEvent(eventId);
        }

        boolean briefFieldConflict = isBriefFieldConflict(issue);
        if (applyToEventDetails && issue.isBriefVersionContradiction()) {
            throw new IllegalArgumentException(
                "Event details synchronize after all brief contradictions are resolved.");
        }
        if (applyToEventDetails && !governanceActor) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Concept governance access is required to update event details.");
        }
        if (applyToEventDetails && !briefFieldConflict) {
            throw new IllegalArgumentException(
                "Event detail updates are only available for brief conflict decisions.");
        }

        if (briefFieldConflict) {
            if (applyToEventDetails) {
                applyBriefFieldDecisionToEvent(eventId, issue, answer);
            }
            discardGeneratedPatches(issueId);
        } else {
            for (ResolutionHandler handler : governanceActor ? resolutionHandlers : List.<ResolutionHandler>of()) {
                if (handler.supports(issue)) {
                    Event event = eventRepository.findEventById(eventId).orElse(null);
                    if (event != null) {
                        Object rawValue = answer.containsKey("value")
                            ? answer.get("value")
                            : answer.get("details");
                        handlerResult = handler.resolve(event, issue,
                            new ResolutionHandler.ResolutionAnswer(rawValue));
                        if (!handlerResult.updatedFields().isEmpty()) {
                            eventRepository.saveEvent(event);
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
        }

        boolean allApplied = governanceActor;
        for (PlanPatch patch : patches) {
            PlanPatch.PatchStatus status = governanceActor
                ? patchApplier.apply(patch)
                : PlanPatch.PatchStatus.GENERATED;
            patch.setStatus(status);
            if (status == PlanPatch.PatchStatus.APPLIED) patch.setAppliedAt(applicationTime.now());
            if (status != PlanPatch.PatchStatus.APPLIED) allApplied = false;
            patchRepository.savePatch(patch);
        }

        boolean isClientResponse = resolvedBy != null && resolvedBy.startsWith("client:");
        boolean isBriefClarification = isBriefClarification(issue);
        issue.setAnswerJson(writeJson(answer));
        issue.setAppliedPatchesJson(writeJson(patches.stream().map(PlanPatch::getId).toList()));
        issue.setStatus(allApplied
            ? PlanningIssue.PlanningIssueStatus.RESOLVED
            : governanceActor && isBriefClarification
                ? PlanningIssue.PlanningIssueStatus.RESOLVED
                : PlanningIssue.PlanningIssueStatus.ANSWERED);
        issue.setResolvedBy(resolvedBy);
        if (allApplied || isClientResponse || (governanceActor && isBriefClarification)) {
            issue.setResolvedAt(applicationTime.now());
        }
        issueRepository.saveIssue(issue);
        Event event = eventRepository.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        if (issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED && isBriefClarification) {
            briefUnderstandingService.applyResolvedClarifications(eventId);
        }
        UUID actorId = parseActorId(resolvedBy);
        collaborationService.synchronizePlanningIssue(
            issue,
            event,
            actorId,
            issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED
                ? "CLARIFICATION_RESOLVED"
                : "CLARIFICATION_ESCALATED",
            issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED
                ? "Clarification resolved"
                : "Clarification requires review"
        );
        if (issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED) {
            collaborationService.notifyPlannerResolved(issue, event, actorId);
        }

        return new ResolutionResult(
            toResponse(issue),
            patches,
            getOpenIssueCount(eventId),
            issue.getStatus() == PlanningIssue.PlanningIssueStatus.RESOLVED
                ? (briefFieldConflict
                    ? applyToEventDetails
                        ? "Brief conflict resolved and the selected value was applied to event details."
                        : "Brief conflict resolved and the Brief Understanding updated."
                    : allApplied
                    ? "Planning issue resolved and plan updated."
                    : "Brief question resolved and the Brief Understanding updated.")
                : "Answer recorded. A planner must review and approve the proposed plan change."
        );
    }

    /** Applies all generated patches after a governance user approves the answer. */
    @Transactional
    public ResolutionResult approveAnswer(UUID eventId, UUID issueId, String approvedBy) {
        return approveAnswer(eventId, issueId, approvedBy, false);
    }

    @Transactional
    public ResolutionResult approveAnswer(
        UUID eventId,
        UUID issueId,
        String approvedBy,
        boolean applyToEventDetails
    ) {
        if (!eventPermissions.canEventAction(eventId.toString(), "EDIT_CONCEPT")) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Concept governance access is required to approve this answer.");
        }
        conceptBaselineService.requireEditableEvent(eventId);
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)
            || issue.getStatus() != PlanningIssue.PlanningIssueStatus.ANSWERED) {
            throw new IllegalArgumentException("Issue is not awaiting Concept approval.");
        }
        boolean briefFieldConflict = isBriefFieldConflict(issue);
        if (applyToEventDetails && issue.isBriefVersionContradiction()) {
            throw new IllegalArgumentException(
                "Event details synchronize after all brief contradictions are resolved.");
        }
        if (applyToEventDetails && !briefFieldConflict) {
            throw new IllegalArgumentException(
                "Event detail updates are only available for brief conflict decisions.");
        }
        if (briefFieldConflict) {
            if (applyToEventDetails) {
                applyBriefFieldDecisionToEvent(eventId, issue, readAnswer(issue.getAnswerJson()));
            }
            discardGeneratedPatches(issueId);
        }
        List<PlanPatch> patches = patchRepository.findByIssueId(issueId);
        for (PlanPatch patch : briefFieldConflict ? List.<PlanPatch>of() : patches) {
            if (patch.getStatus() == PlanPatch.PatchStatus.GENERATED) {
                PlanPatch.PatchStatus status = patchApplier.apply(patch);
                patch.setStatus(status);
                if (status == PlanPatch.PatchStatus.APPLIED) patch.setAppliedAt(applicationTime.now());
                patchRepository.savePatch(patch);
            }
        }
        boolean applied = briefFieldConflict
            || patches.stream().allMatch(p -> p.getStatus() == PlanPatch.PatchStatus.APPLIED);
        if (!applied) throw new IllegalStateException("One or more proposed changes could not be applied.");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
        issue.setResolvedBy(approvedBy);
        issue.setResolvedAt(applicationTime.now());
        PlanningIssue saved = issueRepository.saveIssue(issue);
        if (saved.isBriefClarification()) {
            briefUnderstandingService.applyResolvedClarifications(eventId);
        }
        synchronize(saved, parseActorId(approvedBy), "CLARIFICATION_APPROVED", "Concept change approved");
        return new ResolutionResult(toResponse(saved), patches,
            getOpenIssueCount(eventId), briefFieldConflict
                ? applyToEventDetails
                    ? "Brief conflict approved and the selected value was applied to event details."
                    : "Brief conflict approved and the Brief Understanding updated."
                : "Proposed Concept change approved and applied.");
    }

    private void applyBriefFieldDecisionToEvent(
        UUID eventId,
        PlanningIssue issue,
        Map<String, Object> answer
    ) {
        ResolutionHandler handler = resolutionHandlers.stream()
            .filter(candidate -> candidate.supports(issue))
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException(
                "No event detail handler supports this brief conflict field."));
        Event event = eventRepository.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        Object rawValue = answer.containsKey("value")
            ? answer.get("value")
            : answer.containsKey(issue.getFieldPath())
                ? answer.get(issue.getFieldPath())
                : answer.get("details");
        ResolutionHandler.ResolutionExecutionResult result = handler.resolve(
            event,
            issue,
            new ResolutionHandler.ResolutionAnswer(rawValue)
        );
        if (!result.updatedFields().isEmpty()) {
            eventRepository.saveEvent(event);
            log.debug("Brief conflict resolution updated event {}: {}", eventId,
                result.updatedFields());
        }
    }

    private void discardGeneratedPatches(UUID issueId) {
        patchRepository.findByIssueId(issueId).stream()
            .filter(patch -> patch.getStatus() == PlanPatch.PatchStatus.GENERATED)
            .forEach(patch -> {
                patch.setStatus(PlanPatch.PatchStatus.REJECTED);
                patchRepository.savePatch(patch);
            });
    }

    private Map<String, Object> readAnswer(String answerJson) {
        try {
            return objectMapper.readValue(answerJson, objectMapper.getTypeFactory()
                .constructMapType(Map.class, String.class, Object.class));
        } catch (Exception exception) {
            throw new IllegalStateException("Could not read the recorded brief conflict answer.", exception);
        }
    }

    /** Rejects a proposed answer without changing the authoritative plan. */
    @Transactional
    public PlanningIssueResponse rejectAnswer(UUID eventId, UUID issueId, String rejectedBy) {
        if (!eventPermissions.canEventAction(eventId.toString(), "EDIT_CONCEPT")) {
            throw new org.springframework.security.access.AccessDeniedException(
                "Concept governance access is required to reject this answer.");
        }
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)
            || issue.getStatus() != PlanningIssue.PlanningIssueStatus.ANSWERED) {
            throw new IllegalArgumentException("Issue is not awaiting Concept approval.");
        }
        patchRepository.findByIssueId(issueId).forEach(patch -> {
            patch.setStatus(PlanPatch.PatchStatus.REJECTED);
            patchRepository.savePatch(patch);
        });
        issue.setStatus(PlanningIssue.PlanningIssueStatus.REOPENED);
        issue.setResolvedBy(rejectedBy);
        issue.setResolvedAt(null);
        PlanningIssue saved = issueRepository.saveIssue(issue);
        synchronize(saved, parseActorId(rejectedBy), "CLARIFICATION_REJECTED", "Concept change rejected");
        return toResponse(saved);
    }

    @Transactional
    public PlanningIssueResponse dismissIssue(UUID eventId, UUID issueId, UUID actorId) {
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        if (issue.isBriefVersionContradiction()) {
            throw new IllegalArgumentException("Choose a value to resolve this brief contradiction.");
        }
        if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.OPEN
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.REOPENED
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.ESCALATED) {
            throw new IllegalArgumentException("Only an open or client-pending question can be dismissed.");
        }
        issue.setStatus(PlanningIssue.PlanningIssueStatus.DISMISSED);
        issue.setResolvedAt(applicationTime.now());
        PlanningIssue saved = issueRepository.saveIssue(issue);
        synchronize(saved, actorId, "CLARIFICATION_DISMISSED", "Clarification dismissed");
        return toResponse(saved);
    }

    @Transactional
    public PlanningIssueResponse reopenIssue(UUID eventId, UUID issueId, UUID actorId) {
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        if (issue.getStatus() != PlanningIssue.PlanningIssueStatus.RESOLVED
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.DISMISSED) {
            throw new IllegalArgumentException("Only a settled question can be reopened.");
        }
        issue.setStatus(PlanningIssue.PlanningIssueStatus.REOPENED);
        issue.setResolvedAt(null);
        issue.setResolvedBy(null);
        PlanningIssue saved = issueRepository.saveIssue(issue);
        synchronize(saved, actorId, "CLARIFICATION_REOPENED", "Clarification reopened");
        return toResponse(saved);
    }

    private PlanningIssueResponse toResponse(PlanningIssue issue) {
        var eventToday = eventRepository.findEventById(issue.getEventId())
            .flatMap(applicationTime::todayForEventIfKnown)
            .orElse(null);
        return PlanningIssueResponse.from(issue, eventToday);
    }

    private PlanningIssue ensureSchema(PlanningIssue issue) {
        if (answerSchemaFactory.applyTo(issue)) {
            issueRepository.saveIssue(issue);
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
            log.warn("Failed to serialize resolution data ({}).", e.getClass().getSimpleName());
            return "{}";
        }
    }

    private UUID parseActorId(String resolvedBy) {
        try {
            return resolvedBy == null ? null : UUID.fromString(resolvedBy);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private boolean isBriefClarification(PlanningIssue issue) {
        return issue.isBriefClarification();
    }

    private boolean isBriefFieldConflict(PlanningIssue issue) {
        return issue.isBriefClarification()
            && issue.getResolutionItemType() == ResolutionItemType.CONFLICTING_INFORMATION
            && issue.getFieldPath() != null;
    }

    private void validateStructuredBriefAnswer(PlanningIssue issue, Map<String, Object> answer) {
        tools.jackson.databind.JsonNode proposed;
        try {
            proposed = objectMapper.readTree(issue.getProposedValue());
        } catch (Exception ignored) {
            return;
        }
        if (!proposed.isArray() && !proposed.isObject()) return;
        Object value = answer.get("value");
        if (!(value instanceof String text)) {
            throw new IllegalArgumentException("Select one of the structured brief values.");
        }
        try {
            var selected = objectMapper.readTree(text);
            if (proposed.isArray() != selected.isArray()
                || proposed.isObject() != selected.isObject()) {
                throw new IllegalArgumentException("Select one of the structured brief values.");
            }
        } catch (IllegalArgumentException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new IllegalArgumentException("Select one of the structured brief values.");
        }
    }

    private void synchronize(
        PlanningIssue issue,
        UUID actorId,
        String activityType,
        String summary
    ) {
        Event event = eventRepository.findEventById(issue.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + issue.getEventId()));
        collaborationService.synchronizePlanningIssue(
            issue,
            event,
            actorId,
            activityType,
            summary
        );
    }

    public record ResolutionResult(
        PlanningIssueResponse issue,
        List<PlanPatch> appliedPatches,
        long remainingOpenIssues,
        String message
    ) {}

}
