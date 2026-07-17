package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDocument;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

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
        List<ObjectiveSummary> objectives,
        List<String> scopeInclusions,
        List<String> scopeExclusions,
        List<String> scopeDeliverables,
        BudgetEstimateSummary budgetEstimate
    ) {
        public record ObjectiveSummary(String text, String target, int priority) {}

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
            objectives,
            scope != null ? scope.inclusions() : List.of(),
            scope != null ? scope.exclusions() : List.of(),
            scope != null ? scope.deliverables() : List.of(),
            budgetEstimate
        );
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
