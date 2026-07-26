package org.i19n.eventorch.modules.event.intake.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.ExtractionStatus;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefAnalysis;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.planning.application.planning.SystemRulePlanningIssueService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.EventProjectionService;
import org.i19n.eventorch.modules.event.planning.application.EventDocumentService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefIngestionService {

    private final BriefAnalysisPipeline briefAnalysisPipeline;
    private final BriefDocumentRepository documentRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final BriefUnderstandingService briefUnderstandingService;
    private final SystemRulePlanningIssueService systemRulePlanningIssueService;
    private final EventProjectionService eventProjectionService;
    private final PlanningIssueRepository planningIssueRepository;
    private final PlanningIssueAnswerSchemaFactory planningIssueAnswerSchemaFactory;
    private final EventDocumentService eventDocumentService;
    private final BriefDateNormalizer dateNormalizer;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record BriefIngestionResult(
        UUID planId,
        UUID documentId,
        UUID fileDocumentId,
        UUID analysisId,
        int versionNumber,
        String eventName,
        String eventSlug
    ) {}

    /** The uploaded file's bytes, present only when the brief was submitted with a file. */
    public record UploadedFile(String filename, String contentType, byte[] content) {}

    @Transactional
    public BriefIngestionResult ingest(
        UUID eventId,
        UUID organizationId,
        UUID userId,
        String rawText,
        String source,
        UploadedFile uploadedFile
    ) {
        int nextVersion = (int) documentRepository.countByEventId(eventId) + 1;

        BriefDocument document = new BriefDocument();
        document.setEventId(eventId);
        document.setOrganizationId(organizationId);
        document.setVersionNumber(nextVersion);
        document.setRawText(rawText);
        document.setSource(source != null ? source : "PASTED");
        document.setCreatedBy(userId);
        if (uploadedFile != null) {
            var stored = eventDocumentService.storeDocument(
                eventId, "BRIEF_SOURCE",
                uploadedFile.filename(), uploadedFile.contentType(), uploadedFile.content(),
                userId, rawText
            );
            document.setDocumentId(stored.getId());
        }
        documentRepository.save(document);

        BriefAnalysis analysis = new BriefAnalysis();
        analysis.setDocumentId(document.getId());
        analysis.setPipelineVersion("v1");
        analysis.setStatus("PENDING");
        analysis.setStartedAt(Instant.now());
        analysisRepository.save(analysis);

        BriefAnalysisPipeline.BriefAnalysisResult result;
        try {
            result = briefAnalysisPipeline.analyze(
                new BriefAnalysisPipeline.BriefAnalysisRequest(rawText, source));
        } catch (Exception e) {
            log.error("Brief analysis pipeline failed for document {}: {}",
                document.getId(), e.getMessage(), e);
            analysis.setStatus("FAILED");
            analysis.setCompletedAt(Instant.now());
            analysis.setUpdatedAt(Instant.now());
            analysisRepository.save(analysis);
            throw e;
        }

        analysis.setClassificationJson(serialize(result.classification()));
        analysis.setNormalizationJson(serialize(result.normalization()));
        analysis.setAssumptionsJson(serialize(result.assumptions()));
        analysis.setMissingFieldsJson(serialize(result.clarificationQuestions()));
        analysis.setStatus("COMPLETE");
        analysis.setCompletedAt(Instant.now());
        analysisRepository.save(analysis);

        CorporateEventPlan plan = planRepository
            .findFirstByEventIdOrderByCreatedAtDesc(eventId)
            .orElseGet(() -> createPlan(eventId, userId));

        applyClassification(plan, result.classification());
        plan.setAnalysisId(analysis.getId());

        if (result.classification() != null && !result.classification().isCorporateEvent()) {
            plan.setStatus(EventPlanStatus.UNSUPPORTED_EVENT_TYPE);
            plan.setUpdatedAt(Instant.now());
            planRepository.save(plan);
            throw new IllegalStateException(
                result.classification().rejectionMessage() != null
                    ? result.classification().rejectionMessage()
                    : "This event type is not supported for corporate planning."
            );
        }

        plan.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        plan.setUpdatedAt(Instant.now());
        if (nextVersion > 1) {
            plan.setBigIdeaJson(null);
        }

        CorporateEventNormalization normalization = result.normalization();
        if (normalization != null && normalization.eventIdentity() != null
            && normalization.eventIdentity().eventName() != null
            && !normalization.eventIdentity().eventName().isBlank()) {
            plan.setEventName(normalization.eventIdentity().eventName().trim());
        }

        planRepository.save(plan);

        briefUnderstandingService.createOrReplaceDraft(
            plan.getId(),
            eventId,
            document.getId(),
            normalization,
            userId
        );
        systemRulePlanningIssueService.syncFromNormalization(eventId, normalization);
        persistAssumptions(plan.getId(), result.assumptions());

        List<BriefExtractionResult.ExtractedField> extractionFields =
            enrichFromNormalization(result.extractedFields(), normalization);

        Event event = eventRepository.findById(eventId).orElse(null);
        // Data flows one way: brief -> UOB -> event. The Brief Understanding is
        // the single source of truth for brief-derived fields; the event stores
        // them as a downstream projection (they are read-only on the event form).
        //
        //  * First ingest (v1): the brief defines the event, so it seeds and
        //    overwrites the event authoritatively and raises NO contradictions.
        //  * Re-ingest (v2+): the event faithfully mirrors the current UOB, so a
        //    RECONCILE pass surfaces genuine brief-version DRIFT — the new brief
        //    disagreeing with the current understanding — for the planner to
        //    resolve through the existing flow.
        boolean firstIngest = nextVersion == 1;

        if (event != null && !event.isGraphLocked()) {
            if (firstIngest) {
                // Drop AI within-brief CONFLICTING fields: there is no prior
                // version to reconcile against on the very first ingest.
                List<BriefExtractionResult.ExtractedField> seedFields = extractionFields == null
                    ? null
                    : extractionFields.stream()
                        .filter(f -> f.status() != ExtractionStatus.CONFLICTING)
                        .toList();
                preApplyNormalizationToEvent(event, normalization, true);
                eventProjectionService.apply(event, seedFields,
                    EventProjectionService.ProjectionMode.AUTHORITATIVE);
                eventRepository.save(event);
            } else {
                // On brief re-ingest, stale contradictions from the previous brief version
                // become irrelevant. Clear any unresolved contradictions before processing
                // the new brief so the planner sees only fresh drift conflicts against the
                // current Understanding.
                clearStaleBriefContradictions(eventId);

                EventProjectionService.ProjectionResult projection =
                    eventProjectionService.apply(event, extractionFields,
                        EventProjectionService.ProjectionMode.RECONCILE,
                        EventProjectionService.ProjectionContext.RE_INGEST_DRIFT);
                eventRepository.save(event);

                List<PlanningIssue> newIssues = newProjectionIssues(projection.newIssues(), eventId);
                if (!newIssues.isEmpty()) {
                    for (PlanningIssue issue : newIssues) {
                        planningIssueAnswerSchemaFactory.applyTo(issue);
                        planningIssueRepository.save(issue);
                    }
                }
                briefUnderstandingService.appendConflictContradictions(
                    plan.getId(),
                    projection.newIssues()
                );
            }
        }

        return new BriefIngestionResult(
            plan.getId(),
            document.getId(),
            document.getDocumentId(),
            analysis.getId(),
            nextVersion,
            event != null ? event.getName() : plan.getEventName(),
            event != null ? event.getSlug() : null
        );
    }

    /**
     * Pre-apply normalization values to event fields that hold system defaults.
     * This prevents {@code EventProjectionService} from creating false
     * CONFLICTING_INFORMATION issues when a Plan Engine event (no manual planner
     * input) is compared against brief-derived values. Only system-default values
     * are overwritten; manually set planner values are left untouched.
     * <p>
     * The event name is the canonical signal: placeholder names like
     * {@code "Drafting event…"} and {@code "Planning brief intake"} indicate the
     * event was created by the Plan Engine, not manually by a planner.
     */
    private void preApplyNormalizationToEvent(
        Event event,
        CorporateEventNormalization normalization,
        boolean isBriefDerived
    ) {
        if (normalization == null || normalization.eventIdentity() == null) {
            return;
        }
        CorporateEventNormalization.EventIdentity identity = normalization.eventIdentity();

        if (isBriefDerived
            && identity.eventName() != null && !identity.eventName().isBlank()
            && !identity.eventName().trim().equals(event.getName())) {
            event.rename(identity.eventName().trim());
        }

        if (isBriefDerived
            && identity.timezone() != null && !identity.timezone().isBlank()
            && !identity.timezone().trim().equals(event.getTimezone())) {
            event.setTimezone(identity.timezone().trim());
        }

        if (isBriefDerived
            && event.getStartDate() == null
            && identity.dates() != null && !identity.dates().isEmpty()) {
            String first = identity.dates().stream()
                .filter(d -> d != null && !d.isBlank())
                .findFirst().orElse(null);
            if (first != null) {
                try { event.setStartDate(LocalDate.parse(first.trim())); }
                catch (Exception ignored) { }
            }
        }

        if (isBriefDerived) {
            CorporateEventNormalization.VenueAndSpaces venue = normalization.venueAndSpaces();
            if (event.getVenueName() == null
                && venue != null && venue.venueName() != null && !venue.venueName().isBlank()) {
                event.setVenueName(venue.venueName().trim());
            }

            CorporateEventNormalization.Audience audience = normalization.audience();
            if (event.getAttendeeCount() == null
                && audience != null && audience.planningAttendance() != null) {
                event.setAttendeeCount(audience.planningAttendance());
            }

            CorporateEventNormalization.Budget budget = normalization.budget();
            if (event.getPlanningBudget() == null
                && budget != null && budget.total() != null) {
                event.setPlanningBudget(BigDecimal.valueOf(budget.total()));
            }
        }
    }

    private List<PlanningIssue> newProjectionIssues(
        List<PlanningIssue> candidates,
        UUID eventId
    ) {
        if (candidates == null || candidates.isEmpty()) {
            return List.of();
        }

        Map<String, PlanningIssue> byFieldPath = candidates.stream()
            .filter(issue -> issue.getFieldPath() != null && !issue.getFieldPath().isBlank())
            .collect(Collectors.toMap(
                PlanningIssue::getFieldPath,
                Function.identity(),
                (first, ignored) -> first,
                LinkedHashMap::new
            ));
        if (byFieldPath.isEmpty()) {
            return candidates;
        }

        Collection<String> fieldPaths = byFieldPath.keySet();
        List<PlanningIssue> existing = planningIssueRepository
            .findByEventIdAndSourceAndStatusAndFieldPathIn(
                eventId,
                PlanningIssue.PlanningIssueSource.AI_INFERRED,
                PlanningIssue.PlanningIssueStatus.OPEN,
                fieldPaths
            );
        existing.stream()
            .map(PlanningIssue::getFieldPath)
            .filter(Objects::nonNull)
            .forEach(byFieldPath::remove);

        List<PlanningIssue> withoutFieldPath = candidates.stream()
            .filter(issue -> issue.getFieldPath() == null || issue.getFieldPath().isBlank())
            .toList();
        List<PlanningIssue> result = new ArrayList<>(withoutFieldPath);
        result.addAll(byFieldPath.values());
        return result;
    }

    private List<BriefExtractionResult.ExtractedField> enrichFromNormalization(
        List<BriefExtractionResult.ExtractedField> fields,
        CorporateEventNormalization normalization
    ) {
        if (normalization == null) {
            return fields;
        }
        List<BriefExtractionResult.ExtractedField> enriched =
            new ArrayList<>(fields != null ? fields : List.of());
        BigDecimal confidence = normalization.overallConfidence();
        CorporateEventNormalization.EventIdentity identity = normalization.eventIdentity();
        CorporateEventNormalization.VenueAndSpaces venue = normalization.venueAndSpaces();
        CorporateEventNormalization.Audience audience = normalization.audience();
        CorporateEventNormalization.Budget budget = normalization.budget();

        if (audience != null && audience.hasBreakdown() && audience.planningAttendance() != null) {
            enriched.removeIf(f ->
                "attendeeCount".equals(f.fieldPath())
                    || "audience.onsitePlanningCount".equals(f.fieldPath()));
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "attendeeCount",
                audience.planningAttendance().toString(),
                confidence,
                "Audience",
                "Total on-site audience derived from the audience breakdown"
            ));
        }

        if (identity != null
            && identity.hostOrganisation() != null && !identity.hostOrganisation().isBlank()
            && !hasField(enriched, "corporateClient")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "corporateClient", identity.hostOrganisation().trim(),
                confidence, "Event Identity", identity.hostOrganisation()));
        }
        if (identity != null
            && identity.timezone() != null && !identity.timezone().isBlank()
            && !hasField(enriched, "timezone")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "timezone", identity.timezone().trim(),
                confidence, "Event Identity", identity.timezone()));
        }
        if (venue != null && venue.venueName() != null && !venue.venueName().isBlank()
            && !hasField(enriched, "venueName")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "venueName", venue.venueName().trim(),
                confidence, "Venue & Spaces", venue.venueName()));
        }
        if (audience != null && audience.planningAttendance() != null
            && !hasField(enriched, "attendeeCount")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "attendeeCount", audience.planningAttendance().toString(),
                confidence, "Audience", audience.planningAttendance().toString()));
        }
        if (budget != null && budget.total() != null
            && !hasField(enriched, "planningBudget")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "planningBudget", BigDecimal.valueOf(budget.total()).toPlainString(),
                confidence, "Budget", budget.total().toString()));
        }
        if (budget != null && budget.currency() != null && !budget.currency().isBlank()
            && !hasField(enriched, "planningCurrency")) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "planningCurrency", budget.currency().trim(),
                confidence, "Budget", budget.currency()));
        }

        canonicalizeExplicitDateFields(enriched, confidence);

        List<String> dates = identity != null ? identity.dates() : null;
        if (dates != null && !dates.isEmpty()) {
            List<LocalDate> parsed = dates.stream()
                .filter(d -> d != null && !d.isBlank())
                .flatMap(d -> dateNormalizer.extractDates(d).stream())
                .sorted()
                .distinct()
                .toList();
            if (!parsed.isEmpty()) {
                // The gateway may emit the whole range as one raw
                // "eventIdentity.dates" field whose value is a date list —
                // downstream comparison would misread it as a contradiction
                // of its own boundary dates. Replace any raw date field with
                // the parsed split (same replacement pattern as the audience
                // breakdown above).
                enriched.removeIf(f ->
                    "eventIdentity.dates".equals(f.fieldPath())
                        || "startDate".equals(f.fieldPath())
                        || "endDate".equals(f.fieldPath()));
                enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                    "startDate", parsed.getFirst().toString(),
                    confidence, "Event Identity", dates.toString()));
            }
            if (parsed.size() > 1) {
                enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                    "endDate", parsed.getLast().toString(),
                    confidence, "Event Identity", dates.toString()));
            }
        }

        if (normalization.clarificationQuestions() != null) {
            for (CorporateEventNormalization.ClarificationQuestionItem gap
                : normalization.clarificationQuestions()) {
                if (gap == null || gap.fieldPath() == null || gap.fieldPath().isBlank()
                    || hasField(enriched, gap.fieldPath())) {
                    continue;
                }
                enriched.add(BriefExtractionResult.ExtractedField.missingField(
                    gap.fieldPath(),
                    gap.phase(),
                    gap.question()
                ));
            }
        }

        if (normalization.contradictions() != null) {
            for (CorporateEventNormalization.ContradictionItem contradiction
                : normalization.contradictions()) {
                String fieldPath = contradictionFieldPath(contradiction);
                if (fieldPath == null || hasField(enriched, fieldPath)) {
                    continue;
                }
                enriched.add(BriefExtractionResult.ExtractedField.conflictingField(
                    fieldPath,
                    contradictionValue(contradiction),
                    "Contradictions",
                    contradictionEvidence(contradiction),
                    contradictionQuestion(contradiction)
                ));
            }
        }

        return enriched;
    }

    /**
     * Converts a directly stated AI date fact into Event-facing start/end fields.
     * Some providers correctly see an "Event Date" in the brief but mark the raw
     * `eventIdentity.dates` extraction as needing review. For parseable ISO
     * dates, the evidence is explicit enough for the normal projection policy to
     * handle it: first ingest applies it, while later ingests still reconcile
     * against the existing UOB/event value.
     */
    private void canonicalizeExplicitDateFields(
        List<BriefExtractionResult.ExtractedField> enriched,
        BigDecimal confidence
    ) {
        List<LocalDate> parsed = enriched.stream()
            .filter(this::isExplicitDateFact)
            .flatMap(field -> dateNormalizer.extractDates(field.value()).stream())
            .sorted()
            .distinct()
            .toList();
        if (parsed.isEmpty()) {
            return;
        }

        enriched.removeIf(field -> isDateProjectionField(field.fieldPath()));
        enriched.add(BriefExtractionResult.ExtractedField.explicitField(
            "startDate",
            parsed.getFirst().toString(),
            confidence,
            "Event Identity",
            parsed.toString()
        ));
        if (parsed.size() > 1) {
            enriched.add(BriefExtractionResult.ExtractedField.explicitField(
                "endDate",
                parsed.getLast().toString(),
                confidence,
                "Event Identity",
                parsed.toString()
            ));
        }
    }

    /**
     * A date fact is safe to canonicalize only when the model says the brief
     * stated it directly. Inferred dates still go through the normal resolution
     * path because the planner should confirm assumptions about timing.
     */
    private boolean isExplicitDateFact(BriefExtractionResult.ExtractedField field) {
        return field != null
            && field.status() == ExtractionStatus.EXPLICIT
            && !field.isInferred()
            && isDateProjectionField(field.fieldPath())
            && field.value() != null
            && !field.value().isBlank();
    }

    /**
     * Date facts can arrive under the AI schema path or the event projection
     * fields. Treat them as one canonical date source before projection.
     */
    private boolean isDateProjectionField(String fieldPath) {
        return "eventIdentity.dates".equals(fieldPath)
            || "startDate".equals(fieldPath)
            || "endDate".equals(fieldPath);
    }

    private String contradictionFieldPath(
        CorporateEventNormalization.ContradictionItem contradiction
    ) {
        if (contradiction == null) return null;
        if (contradiction.field1() != null && !contradiction.field1().isBlank()) {
            return contradiction.field1();
        }
        if (contradiction.field2() != null && !contradiction.field2().isBlank()) {
            return contradiction.field2();
        }
        return null;
    }

    private String contradictionValue(
        CorporateEventNormalization.ContradictionItem contradiction
    ) {
        if (contradiction == null) return null;
        if (contradiction.value1() != null && !contradiction.value1().isBlank()) {
            return contradiction.value1();
        }
        return contradiction.value2();
    }

    private String contradictionQuestion(
        CorporateEventNormalization.ContradictionItem contradiction
    ) {
        if (contradiction != null
            && contradiction.resolution() != null
            && !contradiction.resolution().isBlank()) {
            return contradiction.resolution();
        }
        return "This brief contains conflicting information. Which value should the plan use?";
    }

    private String contradictionEvidence(
        CorporateEventNormalization.ContradictionItem contradiction
    ) {
        if (contradiction == null) return null;
        return List.of(contradiction.value1(), contradiction.value2()).stream()
            .filter(value -> value != null && !value.isBlank())
            .collect(Collectors.joining(" / "));
    }

    private boolean hasField(List<BriefExtractionResult.ExtractedField> fields, String eventField) {
        return fields.stream().anyMatch(f ->
            eventField.equals(f.fieldPath())
            || "corporateClient".equals(eventField) && "eventIdentity.hostOrganisation".equals(f.fieldPath())
            || "timezone".equals(eventField) && "eventIdentity.timezone".equals(f.fieldPath())
            || "venueName".equals(eventField) && "venueAndSpaces.venueName".equals(f.fieldPath())
            || "attendeeCount".equals(eventField) && "audience.onsitePlanningCount".equals(f.fieldPath())
            || "planningBudget".equals(eventField) && "budget.total".equals(f.fieldPath())
            || "planningCurrency".equals(eventField) && "budget.currency".equals(f.fieldPath())
            || "startDate".equals(eventField) && "eventIdentity.dates".equals(f.fieldPath())
            || "endDate".equals(eventField) && "eventIdentity.dates".equals(f.fieldPath()));
    }

    private CorporateEventPlan createPlan(UUID eventId, UUID createdBy) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setEventId(eventId);
        plan.setCategory("CORPORATE_EVENT");
        plan.setCreatedBy(createdBy);
        plan.setStatus(EventPlanStatus.DRAFT);
        return planRepository.save(plan);
    }

    private void applyClassification(CorporateEventPlan plan, CorporateEventClassification c) {
        if (c == null) return;
        if (c.category() != null) plan.setCategory(c.category());
        if (c.primarySubtype() != null) {
            try {
                plan.setPrimarySubtype(CorporateEventSubtype.valueOf(c.primarySubtype()));
            } catch (IllegalArgumentException e) {
                log.warn("Unknown primary subtype: {}", c.primarySubtype());
            }
        }
        plan.setSecondarySubtypes(serialize(c.secondarySubtypes()));
        plan.setClassificationConfidence(c.confidence());
        plan.setClassificationReason(c.reason());
    }

    private void persistAssumptions(UUID planId,
                                    List<CorporateEventNormalization.AssumptionItem> items) {
        assumptionRepository.deleteByPlanId(planId);
        for (CorporateEventNormalization.AssumptionItem item : items) {
            PlannerAssumption pa = new PlannerAssumption();
            pa.setId(UUID.randomUUID());
            pa.setPlanId(planId);
            pa.setAssumption(item.assumption());
            pa.setBasis(item.basis());
            pa.setNeedsReview(item.needsReview());
            pa.setCreatedAt(Instant.now());
            pa.setUpdatedAt(Instant.now());
            assumptionRepository.save(pa);
        }
    }

    public List<org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument> listBriefDocuments(UUID eventId) {
        return documentRepository.findByEventIdOrderByVersionNumberDesc(eventId);
    }

    /**
     * When a new brief version is uploaded (re-ingest), any unresolved
     * contradictions from the previous brief version are stale and irrelevant.
     * Clear them so the planner sees only fresh drift contradictions against
     * the current Understanding, not old unresolved questions.
     */
    private void clearStaleBriefContradictions(UUID eventId) {
        List<PlanningIssue> staleIssues = planningIssueRepository
            .findByEventIdAndSourceAndStatusAndResolutionItemType(
                eventId,
                PlanningIssue.PlanningIssueSource.AI_INFERRED,
                PlanningIssue.PlanningIssueStatus.OPEN,
                ResolutionItemType.CONFLICTING_INFORMATION
            );
        for (PlanningIssue issue : staleIssues) {
            planningIssueRepository.delete(issue);
        }
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "{}"; }
    }
}
