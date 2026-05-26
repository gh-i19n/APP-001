package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanPatchRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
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
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public List<PlanningIssueResponse> getIssues(UUID eventId) {
        return issueRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .map(PlanningIssueResponse::from).toList();
    }

    public List<PlanningIssueResponse> getOpenIssues(UUID eventId) {
        return issueRepository.findByEventIdAndStatusOrderBySeverityAscCreatedAtAsc(
            eventId, PlanningIssue.PlanningIssueStatus.OPEN).stream()
            .map(PlanningIssueResponse::from).toList();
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
            && issue.getStatus() != PlanningIssue.PlanningIssueStatus.REOPENED) {
            throw new IllegalArgumentException("Issue is not open. Current status: " + issue.getStatus());
        }

        List<String> errors = answerValidator.validate(issue.getAnswerSchemaJson(), answer);
        if (!errors.isEmpty()) {
            throw new IllegalArgumentException("Validation failed: " + String.join("; ", errors));
        }

        List<PlanPatch> patches = patchGenerator.generatePatches(
            eventId, issueId, issue.getResolutionStrategy(), answer, issue.getAffectedObjectsJson());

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

        try {
            issue.setAnswerJson(objectMapper.writeValueAsString(answer));
            issue.setAppliedPatchesJson(objectMapper.writeValueAsString(
                patches.stream().map(PlanPatch::getId).toList()));
        } catch (Exception e) {
            log.warn("Failed to serialize issue answer/patches: {}", e.getMessage());
        }

        issue.setStatus(allApplied
            ? PlanningIssue.PlanningIssueStatus.RESOLVED
            : PlanningIssue.PlanningIssueStatus.ESCALATED);
        issue.setResolvedBy(resolvedBy);
        if (allApplied) {
            issue.setResolvedAt(Instant.now());
        }
        issueRepository.save(issue);

        return new ResolutionResult(
            PlanningIssueResponse.from(issue), patches,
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

    @Transactional
    public PlanningIssueResponse createIssue(CreateIssueRequest request) {
        PlanningIssue issue = new PlanningIssue();
        issue.setEventId(request.eventId());
        issue.setQuestion(request.question());
        issue.setReason(request.reason());
        issue.setSeverity(parseEnum(request.severity(), PlanningIssue.PlanningIssueSeverity.MEDIUM));
        issue.setSource(parseEnum(request.source(), PlanningIssue.PlanningIssueSource.AI_INFERRED));
        issue.setExpectedAnswerType(request.expectedAnswerType() != null ? request.expectedAnswerType() : "FREE_TEXT_CONFIRMATION");
        issue.setAnswerSchemaJson(request.answerSchemaJson());
        issue.setAffectedObjectsJson(request.affectedObjectsJson());
        issue.setReadinessWeight(request.readinessWeight() > 0 ? request.readinessWeight() : 5);
        issue.setResolutionStrategy(request.resolutionStrategy() != null ? request.resolutionStrategy() : "MANUAL_REVIEW_REQUIRED");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);
        issueRepository.save(issue);
        return PlanningIssueResponse.from(issue);
    }

    private <T extends Enum<T>> T parseEnum(String value, T defaultValue) {
        if (value == null) return defaultValue;
        try {
            @SuppressWarnings("unchecked")
            Class<T> c = (Class<T>) defaultValue.getClass();
            return Enum.valueOf(c, value.toUpperCase());
        } catch (Exception e) {
            return defaultValue;
        }
    }

    public record ResolutionResult(
        PlanningIssueResponse issue,
        List<PlanPatch> appliedPatches,
        long remainingOpenIssues,
        String message
    ) {}

    public record CreateIssueRequest(
        UUID eventId,
        String question,
        String reason,
        String severity,
        String source,
        String expectedAnswerType,
        String answerSchemaJson,
        String affectedObjectsJson,
        int readinessWeight,
        String resolutionStrategy
    ) {}
}
