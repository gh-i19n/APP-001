package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SystemRulePlanningIssueService {

    private final PlanningIssueRepository issueRepository;
    private final PlanningIssueAnswerSchemaFactory answerSchemaFactory;

    /**
     * Syncs SYSTEM_RULE planning issues from the normalization's detected gaps.
     * - Existing OPEN/DISMISSED SYSTEM_RULE issues are replaced with the latest detection.
     * - RESOLVED/ESCALATED/REOPENED issues are preserved so planner work is never lost.
     * - Gaps whose question exactly matches a preserved issue are skipped (already actioned).
     */
    @Transactional
    public void syncFromNormalization(UUID eventId, CorporateEventNormalization normalization) {
        if (normalization == null) return;

        List<CorporateEventNormalization.ClarificationQuestionItem> gaps =
            normalization.clarificationQuestions() != null
                ? normalization.clarificationQuestions()
                : List.of();

        List<PlanningIssue> existing = issueRepository.findByEventIdAndSource(
            eventId, PlanningIssue.PlanningIssueSource.SYSTEM_RULE);

        Set<String> preservedQuestions = existing.stream()
            .filter(i -> isPreserved(i.getStatus()))
            .map(PlanningIssue::getQuestion)
            .collect(Collectors.toSet());

        List<PlanningIssue> toDelete = existing.stream()
            .filter(i -> !isPreserved(i.getStatus()))
            .toList();

        if (!toDelete.isEmpty()) {
            issueRepository.deleteAll(toDelete);
            log.debug("Removed {} stale SYSTEM_RULE issues for event {}.", toDelete.size(), eventId);
        }

        List<PlanningIssue> toCreate = new ArrayList<>();
        for (CorporateEventNormalization.ClarificationQuestionItem gap : gaps) {
            String question = gap.question();
            if (question == null || question.isBlank()) continue;
            if (preservedQuestions.contains(question)) continue;
            if (!isPlanningBlocker(gap)) continue;

            PlanningIssue issue = new PlanningIssue();
            issue.setEventId(eventId);
            issue.setQuestion(question);
            issue.setReason(buildReason(gap));
            issue.setSeverity(parseSeverity(gap.severity()));
            issue.setSource(PlanningIssue.PlanningIssueSource.SYSTEM_RULE);
            issue.setReadinessWeight(weightFor(gap.severity()));
            issue.setFieldPath(gap.fieldPath());
            answerSchemaFactory.applyTo(issue);
            toCreate.add(issue);
        }

        if (!toCreate.isEmpty()) {
            issueRepository.saveAll(toCreate);
            log.info("Created {} SYSTEM_RULE planning issues for event {}.", toCreate.size(), eventId);
        } else if (gaps.isEmpty()) {
            log.debug("No clarification questions remain for event {}.", eventId);
        }
    }

    private static final Set<String> PLANNING_BLOCKER_FIELDS = Set.of(
        "eventIdentity.dates", "audience.onsitePlanningCount",
        "budget.total", "venueAndSpaces.venueName", "objectives.primaryObjective"
    );

    private boolean isPlanningBlocker(CorporateEventNormalization.ClarificationQuestionItem gap) {
        String severity = gap.severity();
        if (severity != null) {
            String upper = severity.toUpperCase();
            if ("LOW".equals(upper)) return false;
        }
        String phase = gap.phase();
        if (phase != null && !"PLANNING".equalsIgnoreCase(phase)) return false;
        String fieldPath = gap.fieldPath();
        if (fieldPath != null && !PLANNING_BLOCKER_FIELDS.contains(fieldPath)) return false;
        return true;
    }

    private boolean isPreserved(PlanningIssue.PlanningIssueStatus status) {
        return status == PlanningIssue.PlanningIssueStatus.RESOLVED
            || status == PlanningIssue.PlanningIssueStatus.ESCALATED
            || status == PlanningIssue.PlanningIssueStatus.REOPENED;
    }

    private String buildReason(
        CorporateEventNormalization.ClarificationQuestionItem gap
    ) {
        if (gap.phase() != null && !gap.phase().isBlank()) {
            return "Required for the " + gap.phase().toLowerCase().replace("_", " ") + " phase.";
        }
        return null;
    }

    private PlanningIssue.PlanningIssueSeverity parseSeverity(String severity) {
        if (severity == null) return PlanningIssue.PlanningIssueSeverity.MEDIUM;
        return switch (severity.toUpperCase()) {
            case "CRITICAL" -> PlanningIssue.PlanningIssueSeverity.CRITICAL;
            case "HIGH"     -> PlanningIssue.PlanningIssueSeverity.HIGH;
            case "LOW"      -> PlanningIssue.PlanningIssueSeverity.LOW;
            default         -> PlanningIssue.PlanningIssueSeverity.MEDIUM;
        };
    }

    private int weightFor(String severity) {
        if (severity == null) return 5;
        return switch (severity.toUpperCase()) {
            case "CRITICAL" -> 10;
            case "HIGH"     -> 7;
            case "LOW"      -> 3;
            default         -> 5;
        };
    }
}
