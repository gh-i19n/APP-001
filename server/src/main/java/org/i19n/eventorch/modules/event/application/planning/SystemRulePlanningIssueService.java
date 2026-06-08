package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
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

        List<CorporateEventNormalization.MissingFieldItem> gaps =
            normalization.missingFields() != null ? normalization.missingFields() : List.of();

        if (gaps.isEmpty()) {
            log.debug("No structural gaps detected for event {}; skipping SYSTEM_RULE sync.", eventId);
            return;
        }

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
        for (CorporateEventNormalization.MissingFieldItem gap : gaps) {
            String question = gap.question();
            if (question == null || question.isBlank()) continue;
            if (preservedQuestions.contains(question)) continue;

            PlanningIssue issue = new PlanningIssue();
            issue.setEventId(eventId);
            issue.setQuestion(question);
            issue.setReason(buildReason(gap));
            issue.setSeverity(parseSeverity(gap.severity()));
            issue.setSource(PlanningIssue.PlanningIssueSource.SYSTEM_RULE);
            issue.setReadinessWeight(weightFor(gap.severity()));
            answerSchemaFactory.applyTo(issue);
            toCreate.add(issue);
        }

        if (!toCreate.isEmpty()) {
            issueRepository.saveAll(toCreate);
            log.info("Created {} SYSTEM_RULE planning issues for event {}.", toCreate.size(), eventId);
        }
    }

    private boolean isPreserved(PlanningIssue.PlanningIssueStatus status) {
        return status == PlanningIssue.PlanningIssueStatus.RESOLVED
            || status == PlanningIssue.PlanningIssueStatus.ESCALATED
            || status == PlanningIssue.PlanningIssueStatus.REOPENED;
    }

    private String buildReason(CorporateEventNormalization.MissingFieldItem gap) {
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
