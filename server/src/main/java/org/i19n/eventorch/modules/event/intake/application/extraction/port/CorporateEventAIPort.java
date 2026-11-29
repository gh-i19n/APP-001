package org.i19n.eventorch.modules.event.intake.application.extraction.port;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.ObjectivePriorityDraft;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;

import java.util.List;

public interface CorporateEventAIPort {

    String providerName();

    default String modelName() { return "unavailable"; }

    boolean available();

    BriefExtractionResult extract(ExtractionPrompt prompt);

    CorporateEventClassification classify(ClassificationPrompt prompt);

    CorporateEventNormalization normalize(NormalizationPrompt prompt);

    BigIdea generateBigIdea(BigIdeaPrompt prompt);

    BigIdea regenerateBigIdeaSection(BigIdeaSectionPrompt prompt);

    ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt);

    BudgetEstimateDraft estimateBudget(BudgetEstimatePrompt prompt);

    /** Suggests event-wide package and service handoffs from approved delivery plans. */
    default CoordinationDependencySuggestions suggestCoordinationDependencies(
        CoordinationDependencyPrompt prompt
    ) {
        return null;
    }

    /** Optional AI candidate pass. Only the risk application service can validate or save its output. */
    default EventRiskSuggestions suggestEventRisks(EventRiskPrompt prompt) { return null; }

    /** Writes short, outcome-first labels for existing risks without changing their descriptions. */
    default EventRiskHeadlines summarizeEventRisks(EventRiskHeadlinePrompt prompt) { return null; }

    record EventRiskPrompt(List<DependencyPackageCandidate> packages,
                           List<ExistingDependencyCandidate> dependencies,
                           List<ControlExceptionCandidate> controlExceptions) {}

    record ControlExceptionCandidate(String type, String title, String detail) {}

    record EventRiskSuggestions(List<EventRiskSuggestion> suggestions) {}

    record EventRiskSuggestion(String packageId, String risk, String headline, String evidence,
                               String triggerCondition, String mitigation,
                               String likelihood, String impact, String confidence) {}

    record EventRiskHeadlinePrompt(List<EventRiskHeadlineInput> risks) {}

    record EventRiskHeadlineInput(String id, String risk, String evidence) {}

    record EventRiskHeadlines(List<EventRiskHeadline> headlines) {}

    record EventRiskHeadline(String id, String headline) {}

    /** Approved work and existing links supplied to an AI provider. */
    record CoordinationDependencyPrompt(
        List<DependencyPackageCandidate> packages,
        List<DependencyServiceCandidate> services,
        List<ExistingDependencyCandidate> existingDependencies,
        boolean requirePackageCoverage,
        boolean packageCoverageRetry,
        String eventStartDate, String eventEndDate, String scheduleBasis,
        List<String> reviewFocus
    ) {
        public CoordinationDependencyPrompt(List<DependencyPackageCandidate> packages,
            List<DependencyServiceCandidate> services, List<ExistingDependencyCandidate> existingDependencies,
            boolean requirePackageCoverage, boolean packageCoverageRetry,
            String eventStartDate, String eventEndDate, String scheduleBasis) {
            this(packages, services, existingDependencies, requirePackageCoverage, packageCoverageRetry,
                eventStartDate, eventEndDate, scheduleBasis, List.of());
        }
        public CoordinationDependencyPrompt(List<DependencyPackageCandidate> packages,
            List<DependencyServiceCandidate> services, List<ExistingDependencyCandidate> existingDependencies,
            boolean requirePackageCoverage, boolean packageCoverageRetry) {
            this(packages, services, existingDependencies, requirePackageCoverage, packageCoverageRetry,
                null, null, "PRE_EVENT_PREPARATION");
        }
    }

    /** The package facts relevant to sequencing work. */
    record DependencyPackageCandidate(
        String id,
        String name,
        String outcome,
        String scope,
        String targetStartDate,
        String targetEndDate,
        String eventCoverage, List<DependencyReadinessOutput> readinessOutputs
    ) {
        public DependencyPackageCandidate(String id, String name, String outcome, String scope,
            String targetStartDate, String targetEndDate) {
            this(id, name, outcome, scope, targetStartDate, targetEndDate, null, List.of());
        }
    }

    /** The service facts relevant to provider handoffs. */
    record DependencyServiceCandidate(
        String id,
        String name,
        String description,
        String packageId,
        String packageName,
        String targetDeliveryDate,
        String eventCoverage, String completionCheck, List<DependencyReadinessOutput> readinessOutputs
    ) {
        public DependencyServiceCandidate(String id, String name, String description, String packageId,
            String packageName, String targetDeliveryDate) {
            this(id, name, description, packageId, packageName, targetDeliveryDate, null, null, List.of());
        }
    }

    record DependencyReadinessOutput(String id, String name, String description,
        String acceptanceCriteria, String readyByDate) {}

    record DependencyHandoffEvidence(String scope, String prerequisite, String waitingWork,
        String predecessorEvidence, String successorEvidence,
        List<String> predecessorSourceIds, List<String> successorSourceIds, String evidenceBasis) {
        public DependencyHandoffEvidence(String scope, String prerequisite, String waitingWork,
            String predecessorEvidence, String successorEvidence) {
            this(scope, prerequisite, waitingWork, predecessorEvidence, successorEvidence,
                List.of(), List.of(), null);
        }
    }

    /** A saved link the provider may flag for reviewed reclassification. */
    record ExistingDependencyCandidate(
        String kind,
        String predecessorId,
        String successorId,
        boolean blocking,
        String reason
    ) {}

    /** The provider's proposed links; the application still validates them. */
    record CoordinationDependencySuggestions(List<CoordinationDependencySuggestion> suggestions,
        String summary, List<String> missingInformation) {
        public CoordinationDependencySuggestions(List<CoordinationDependencySuggestion> suggestions) {
            this(suggestions, null, List.of());
        }
    }

    /** One proposed handoff for a human to review. */
    record CoordinationDependencySuggestion(
        String kind,
        String predecessorId,
        String successorId,
        String relationship,
        Boolean blocking,
        String reason,
        String rationale,
        String confidence,
        DependencyHandoffEvidence handoff
    ) {
        public CoordinationDependencySuggestion(String kind, String predecessorId, String successorId,
            String relationship, Boolean blocking, String reason, String rationale, String confidence) {
            this(kind, predecessorId, successorId, relationship, blocking, reason, rationale, confidence, null);
        }
    }

    record ExtractionPrompt(String rawBrief, String sourceType) {}

    record ClassificationPrompt(
        String rawBrief,
        BriefExtractionResult extraction
    ) {}

    record NormalizationPrompt(
        String rawBrief,
        BriefExtractionResult extraction,
        CorporateEventClassification classification
    ) {}

    record BigIdeaPrompt(
        String eventName,
        String hostOrganisation,
        String eventSubtype,
        String primaryObjective,
        List<String> secondaryObjectives,
        String successCriteria,
        String audienceProfile,
        Integer expectedAttendance,
        String demographics,
        String venueName,
        String venueCity,
        String venueCountry,
        java.math.BigDecimal budgetTotal,
        String budgetCurrency,
        String budgetNotes,
        String programmeFormat,
        String agendaSummary,
        List<String> sessions
    ) {}

    record BigIdeaSectionPrompt(
        String sectionKey,
        BigIdeaPrompt context,
        String currentBigIdeaJson,
        String plannerInstructions
    ) {}

    record ObjectivePrioritiesPrompt(
        String primaryObjective,
        List<String> secondaryObjectives,
        List<String> kpis,
        String successCriteria
    ) {}

    /**
     * Everything the budget estimator needs, drawn from the confirmed
     * Understanding of the Brief. The estimate is grounded on these factors —
     * chiefly location ({@code venueCity}/{@code venueCountry}) and attendance
     * ({@code expectedAttendance}) — measured against {@code givenBudgetTotal}.
     */
    record BudgetEstimatePrompt(
        String eventName,
        String eventType,
        String currency,
        Double givenBudgetTotal,
        String venueName,
        String venueCity,
        String venueCountry,
        Integer expectedAttendance,
        String duration,
        boolean multiDay,
        List<String> scopeInclusions,
        List<String> scopeExclusions,
        List<String> scopeDeliverables,
        String programmeFormat,
        List<String> sessions,
        /**
         * The complete Understanding of the Brief.
         *
         * Selection reads {@code scope} as the foundation and every other
         * section as corroborating detail, so the whole document travels rather
         * than a flattened projection of it. The retired condition system's
         * core defect was reading three fields — clarification questions,
         * assumptions, audience profile — and missing the structured
         * accommodation, transport, and catering sections that held the actual
         * answer (ADR-019).
         */
        CorporateEventNormalization understanding,
        /** The closed vocabulary this event may select from. */
        List<CatalogServiceOption> catalogServices
    ) {}

    /** One external service the estimate may select, as offered to the model. */
    record CatalogServiceOption(
        String slug,
        String displayName,
        /**
         * The capability this service reports under — the same heading its budget
         * line will carry, which is what lets an estimate line be matched to a
         * control account without a second mapping step.
         */
        String capability,
        String category,
        String riskIfMissing
    ) {}
}
