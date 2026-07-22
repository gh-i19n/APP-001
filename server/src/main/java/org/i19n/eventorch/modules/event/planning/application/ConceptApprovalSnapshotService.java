package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;

/**
 * Assembles a client-facing summary of the event concept for the Concept
 * Approval gate — reuses the same canonical sources the planner UI reads
 * from (Big Idea, planning objectives, brief scope) rather than parsing
 * raw JSON blobs a second time.
 */
@Service
@RequiredArgsConstructor
public class ConceptApprovalSnapshotService {

    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final BigIdeaGenerationService bigIdeaGenerationService;
    private final PlanObjectiveService planObjectiveService;
    private final BriefUnderstandingService briefUnderstandingService;
    private final BudgetEstimateService budgetEstimateService;
    private final PlanningIssuePort planningIssuePort;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record ConceptApprovalSnapshot(
        String eventName,
        String startDate,
        String endDate,
        String venueName,
        Integer attendeeCount,
        String bigIdeaTheme,
        String bigIdeaTagline,
        String bigIdeaKeyMessage,
        String businessObjective,
        BigIdea bigIdea,
        List<ObjectiveSummary> objectives,
        AudienceSummary audience,
        SuccessMeasures successMeasures,
        List<String> scopeInclusions,
        List<String> scopeExclusions,
        List<String> scopeDeliverables,
        List<String> constraints,
        List<AssumptionSummary> assumptions,
        List<QuestionDecisionSummary> openQuestionDecisions,
        BudgetEstimateSummary budgetEstimate
    ) {
        public record ObjectiveSummary(String text, String target, int priority) {}

        public record AudienceSummary(
            String profile,
            List<String> segments,
            String demographics,
            String language,
            Integer onsiteCount,
            Integer onlineCount,
            Integer totalReach
        ) {}

        public record SuccessMeasures(List<String> kpis, String successCriteria) {}

        public record AssumptionSummary(String assumption, String basis, boolean needsReview) {}

        public record QuestionDecisionSummary(
            UUID id,
            String question,
            String status,
            String answerJson,
            String resolvedBy,
            Instant resolvedAt
        ) {}

        /**
         * The approved budget estimate analysed against the given budget, shown
         * to the client in the Concept Approval package. Null when the planner
         * has not approved an estimate yet.
         */
        public record BudgetEstimateSummary(
            String currency,
            java.math.BigDecimal givenBudget,
            java.math.BigDecimal estimatedTotal,
            java.math.BigDecimal variance,
            Double variancePercent,
            String status,
            String overallConfidence,
            List<String> factorsConsidered,
            List<CapabilityShare> breakdown
        ) {
            public record CapabilityShare(String capability, java.math.BigDecimal amount, Double shareOfTotal) {}
        }
    }

    @Transactional(readOnly = true)
    public String buildSnapshotJson(UUID eventId) {
        ConceptApprovalSnapshot snapshot = buildSnapshot(eventId);
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (Exception exception) {
            throw new IllegalStateException("Failed to build the concept approval snapshot.", exception);
        }
    }

    /** Stable fingerprint used to bind internal review to this exact package. */
    @Transactional(readOnly = true)
    public String fingerprint(UUID eventId) {
        return fingerprint(buildSnapshotJson(eventId));
    }

    public String fingerprint(String snapshotJson) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(snapshotJson.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
    }

    @Transactional(readOnly = true)
    public ConceptApprovalSnapshot buildSnapshot(UUID eventId) {
        Event event = eventRepository.findById(eventId).orElse(null);
        Optional<CorporateEventPlan> plan = planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId);
        UUID planId = plan.map(CorporateEventPlan::getId).orElse(null);

        BigIdea bigIdea = planId != null ? bigIdeaGenerationService.getBigIdea(planId) : null;

        List<ConceptApprovalSnapshot.ObjectiveSummary> objectives = planId != null
            ? planObjectiveService.getObjectives(planId).stream()
                .map(o -> new ConceptApprovalSnapshot.ObjectiveSummary(o.text(), o.target(), o.priority()))
                .toList()
            : List.of();

        CorporateEventNormalization.Scope scope = planId != null
            ? briefUnderstandingService.currentDraftNormalization(planId)
                .map(CorporateEventNormalization::scope)
                .orElse(null)
            : null;

        CorporateEventNormalization normalization = planId != null
            ? briefUnderstandingService.currentDraftNormalization(planId).orElse(null)
            : null;

        List<ConceptApprovalSnapshot.QuestionDecisionSummary> questionDecisions = planningIssuePort
            .findByEventIdOrderByCreatedAtDesc(eventId).stream()
            .filter(this::isConceptQuestion)
            .map(issue -> new ConceptApprovalSnapshot.QuestionDecisionSummary(
                issue.getId(), issue.getQuestion(), issue.getStatus().name(), issue.getAnswerJson(),
                issue.getResolvedBy(), issue.getResolvedAt()))
            .toList();

        ConceptApprovalSnapshot.BudgetEstimateSummary budgetEstimate = budgetEstimateService
            .approvedDocument(eventId)
            .map(this::toBudgetEstimateSummary)
            .orElse(null);

        return new ConceptApprovalSnapshot(
            event != null ? event.getName() : null,
            event != null && event.getStartDate() != null ? event.getStartDate().toString() : null,
            event != null && event.getEndDate() != null ? event.getEndDate().toString() : null,
            event != null ? event.getVenueName() : null,
            event != null ? event.getAttendeeCount() : null,
            bigIdea != null ? bigIdea.theme() : null,
            bigIdea != null ? bigIdea.tagline() : null,
            bigIdea != null ? bigIdea.keyMessage() : null,
            bigIdea != null ? bigIdea.businessObjective() : null,
            bigIdea,
            objectives,
            audienceSummary(normalization),
            successMeasures(normalization),
            scope != null ? scope.inclusions() : List.of(),
            scope != null ? scope.exclusions() : List.of(),
            scope != null ? scope.deliverables() : List.of(),
            constraints(normalization),
            assumptions(normalization),
            questionDecisions,
            budgetEstimate
        );
    }

    private ConceptApprovalSnapshot.AudienceSummary audienceSummary(CorporateEventNormalization normalization) {
        CorporateEventNormalization.Audience audience = normalization != null ? normalization.audience() : null;
        if (audience == null) return null;
        return new ConceptApprovalSnapshot.AudienceSummary(
            audience.audienceProfile(), audience.audienceSegments(), audience.demographics(), audience.language(),
            audience.onsitePlanningCount(), audience.onlinePlanningCount(), audience.totalReach());
    }

    private ConceptApprovalSnapshot.SuccessMeasures successMeasures(CorporateEventNormalization normalization) {
        CorporateEventNormalization.Objectives objectives = normalization != null ? normalization.objectives() : null;
        if (objectives == null) return null;
        return new ConceptApprovalSnapshot.SuccessMeasures(objectives.kpis(), objectives.successCriteria());
    }

    private List<ConceptApprovalSnapshot.AssumptionSummary> assumptions(CorporateEventNormalization normalization) {
        if (normalization == null || normalization.assumptions() == null) return List.of();
        return normalization.assumptions().stream()
            .map(item -> new ConceptApprovalSnapshot.AssumptionSummary(
                item.assumption(), item.basis(), item.needsReview()))
            .toList();
    }

    private List<String> constraints(CorporateEventNormalization normalization) {
        if (normalization == null) return List.of();
        List<String> items = new ArrayList<>();
        CorporateEventNormalization.VenueAndSpaces venue = normalization.venueAndSpaces();
        if (venue != null) {
            if (venue.requiredSpaces() != null) items.addAll(venue.requiredSpaces());
            addText(items, venue.accessibilityNotes());
        }
        CorporateEventNormalization.Budget budget = normalization.budget();
        if (budget != null) addText(items, budget.notes());
        CorporateEventNormalization.AccessibilityAndInclusion accessibility = normalization.accessibilityAndInclusion();
        if (accessibility != null) {
            addText(items, accessibility.dietaryAccommodation());
            addText(items, accessibility.additionalRequirements());
        }
        CorporateEventNormalization.ComplianceAndGovernance governance = normalization.complianceAndGovernance();
        if (governance != null) {
            if (governance.requiresDataProtection()) items.add("Data-protection compliance required");
            if (governance.requiresInsurance()) items.add("Event insurance required");
            if (governance.requiresHealthAndSafety()) items.add("Health and safety controls required");
            if (governance.requiresRiskAssessment()) items.add("Formal risk assessment required");
            if (governance.requiresLicensing()) items.add("Licensing required");
            if (governance.requiresAccessibilityCompliance()) items.add("Accessibility compliance required");
            addText(items, governance.governanceNotes());
        }
        return items.stream().filter(item -> item != null && !item.isBlank()).distinct().toList();
    }

    private void addText(List<String> items, String value) {
        if (value != null && !value.isBlank()) items.add(value.trim());
    }

    private boolean isConceptQuestion(PlanningIssue issue) {
        ResolutionItemType type = issue.getResolutionItemType();
        return type == null
            || type == ResolutionItemType.MISSING_INFORMATION
            || type == ResolutionItemType.AMBIGUOUS_INFORMATION
            || type == ResolutionItemType.CONFLICTING_INFORMATION
            || type == ResolutionItemType.INVALID_INFORMATION
            || type == ResolutionItemType.CLIENT_DECISION
            || type == ResolutionItemType.PLANNER_DECISION
            || type == ResolutionItemType.BUDGET_DECISION
            || type == ResolutionItemType.FEASIBILITY_CHECK;
    }

    private ConceptApprovalSnapshot.BudgetEstimateSummary toBudgetEstimateSummary(
            BudgetEstimateDocument document) {
        BudgetEstimateAnalysis analysis = document != null ? document.analysis() : null;
        if (analysis == null) {
            return null;
        }
        List<ConceptApprovalSnapshot.BudgetEstimateSummary.CapabilityShare> breakdown =
            analysis.breakdown().stream()
                .map(item -> new ConceptApprovalSnapshot.BudgetEstimateSummary.CapabilityShare(
                    item.capabilityType() != null ? item.capabilityType().name() : null,
                    item.amount(),
                    item.shareOfTotal()))
                .toList();
        return new ConceptApprovalSnapshot.BudgetEstimateSummary(
            analysis.currency(),
            analysis.givenBudget(),
            analysis.estimatedTotal(),
            analysis.variance(),
            analysis.variancePercent(),
            analysis.status() != null ? analysis.status().name() : null,
            analysis.overallConfidence(),
            analysis.factorsConsidered(),
            breakdown
        );
    }
}
