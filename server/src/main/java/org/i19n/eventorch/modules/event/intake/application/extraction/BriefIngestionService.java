package org.i19n.eventorch.modules.event.intake.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefAnalysis;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.BriefIdentityChoice;
import org.i19n.eventorch.modules.event.intake.application.EventProjectionService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefIngestionService {

    private final ApplicationTime applicationTime;

    private final BriefDocumentRepository documentRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final BriefUnderstandingService briefUnderstandingService;
    private final BriefTitleResolver titles;
    private final BriefVersionReconciler versionReconciler;
    private final org.i19n.eventorch.modules.event.intake.application.GeneratedBriefMapper generatedBriefs;
    private final org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository metadataRepository;
    private final EventProjectionService eventProjectionService;
    private final PlanningIssueRepository planningIssueRepository;
    private final PlanningIssueAnswerSchemaFactory planningIssueAnswerSchemaFactory;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /** The uploaded file's bytes, present only when the brief was submitted with a file. */
    public record UploadedFile(String filename, String contentType, byte[] content) {}

    @Transactional
    public void publish(UUID documentId, UUID userId,
        BriefAnalysisPipeline.BriefAnalysisResult result, BriefIdentityChoice identityChoice) {
        BriefDocument document = documentRepository.findById(documentId).orElseThrow();
        UUID eventId = document.getEventId();
        CorporateEventNormalization normalization = result.normalization();
        if (!BriefFactCompiler.reviewable(normalization)) {
            throw new BriefAnalysisFailure("INVALID_RESULT", "Analysis has no reviewable event details.", true);
        }
        BriefAnalysis analysis = new BriefAnalysis();
        analysis.setDocumentId(documentId);
        analysis.setPipelineVersion("v2");
        analysis.setClassificationJson(serialize(result.classification()));
        analysis.setNormalizationJson(serialize(normalization));
        analysis.setAssumptionsJson(serialize(result.assumptions()));
        analysis.setMissingFieldsJson(serialize(result.clarificationQuestions()));
        analysis.setStatus("COMPLETE");
        analysis.setStartedAt(applicationTime.now());
        analysis.setCompletedAt(applicationTime.now());
        analysisRepository.save(analysis);

        CorporateEventPlan plan = planRepository
            .findFirstByEventIdOrderByCreatedAtDesc(eventId)
            .orElseGet(() -> createPlan(eventId, userId));

        CorporateEventNormalization previous = briefUnderstandingService
            .currentDraftNormalization(plan.getId())
            .orElse(null);
        boolean firstIngest = previous == null || !BriefFactCompiler.reviewable(previous);
        boolean sameBriefIdentity = !firstIngest
            && sameDocumentIdentity(plan.getId(), document, identityChoice);
        boolean replaceBrief = !sameBriefIdentity;
        BriefVersionReconciler.Reconciliation revision = sameBriefIdentity
            ? versionReconciler.reconcile(eventId, document.getVersionNumber(), previous, normalization)
            : new BriefVersionReconciler.Reconciliation(normalization, List.of());

        if (replaceBrief) {
            applyClassification(plan, result.classification());
            if (normalization.eventIdentity() != null
                && normalization.eventIdentity().eventName() != null
                && !normalization.eventIdentity().eventName().isBlank()) {
                plan.setEventName(normalization.eventIdentity().eventName().trim());
            }
        }
        plan.setAnalysisId(analysis.getId());

        if (result.classification() != null && !result.classification().isCorporateEvent()) {
            plan.setStatus(EventPlanStatus.UNSUPPORTED_EVENT_TYPE);
            plan.setUpdatedAt(applicationTime.now());
            planRepository.save(plan);
            throw new IllegalStateException(
                result.classification().rejectionMessage() != null
                    ? result.classification().rejectionMessage()
                    : "This event type is not supported for corporate planning."
            );
        }

        plan.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        plan.setUpdatedAt(applicationTime.now());
        planRepository.save(plan);

        Event event=eventRepository.findById(eventId).orElseThrow();
        if(event.isGraphLocked()) throw new IllegalStateException("This event is locked.");
        clearStaleBriefContradictions(eventId);
        var projection = sameBriefIdentity
            ? new EventProjectionService.ProjectionResult(List.of(), List.of(), List.of())
            : eventProjectionService.apply(event,result.extractedFields(),
                EventProjectionService.ProjectionMode.AUTHORITATIVE,
                firstIngest
                    ? EventProjectionService.ProjectionContext.FIRST_INGEST
                    : EventProjectionService.ProjectionContext.RE_INGEST_DRIFT);
        projection.updatedMetadata().forEach(m->{
            m.setSourceBriefId(documentId);
            if (document.getAuthoringSnapshot() != null) {
                var snapshot = generatedBriefs.snapshot(document.getAuthoringSnapshot());
                org.i19n.eventorch.modules.briefauthoring.domain.BriefContent.Field field = snapshot.content().fields().stream()
                    .filter(f -> org.i19n.eventorch.modules.briefauthoring.domain.BriefField.fromKey(f.key()).planningPath != null
                        && org.i19n.eventorch.modules.briefauthoring.domain.BriefField.fromKey(f.key()).planningPath.equals(m.getFieldPath()))
                    .findFirst().orElse(null);
                m.setSource(org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata.ValueSource.IMPORTED);
                m.setConfirmationStatus(org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata.ConfirmationStatus.PROVISIONAL);
                if (field != null) {
                    m.setAuthoringOrigin(field.origin().name());
                    m.setAuthoringDisposition(field.disposition().name());
                    m.setSourceEvidence("Generated source brief: " + field.disposition() + " / " + field.origin() + ". " + m.getSourceEvidence());
                }
            }
        });
        metadataRepository.saveAll(projection.updatedMetadata());
        briefUnderstandingService.createOrReplaceDraft(
            plan.getId(), eventId, documentId, revision.understanding(), userId, replaceBrief, sameBriefIdentity);
        if (revision.issues().isEmpty()) {
            eventProjectionService.synchronize(event,revision.understanding());
        }
        eventRepository.save(event);
        persistAssumptions(plan.getId(),result.assumptions());
        for(var issue:revision.issues()) {
            planningIssueAnswerSchemaFactory.applyTo(issue);
            planningIssueRepository.save(issue);
        }
        briefUnderstandingService.appendConflictContradictions(plan.getId(),revision.issues());


    }

    @Transactional(readOnly = true)
    public void requireResolvedIdentity(UUID documentId, BriefIdentityChoice choice) {
        BriefDocument updated = documentRepository.findById(documentId).orElseThrow();
        planRepository.findFirstByEventIdOrderByCreatedAtDesc(updated.getEventId())
            .ifPresent(plan -> {
                CorporateEventNormalization current = briefUnderstandingService
                    .currentDraftNormalization(plan.getId()).orElse(null);
                if (current != null && BriefFactCompiler.reviewable(current)) {
                    sameDocumentIdentity(plan.getId(), updated, choice);
                }
            });
    }

    private boolean sameDocumentIdentity(UUID planId, BriefDocument updated, BriefIdentityChoice choice) {
        String previousTitle = briefUnderstandingService.currentSourceDocumentId(planId)
            .flatMap(documentRepository::findById)
            .flatMap(this::documentTitle)
            .orElse(null);
        String updatedTitle = documentTitle(updated).orElse(null);
        String previousKey = titles.identityKey(previousTitle);
        String updatedKey = titles.identityKey(updatedTitle);
        if (!previousKey.isEmpty() && !updatedKey.isEmpty()) {
            return previousKey.equals(updatedKey);
        }
        if (choice == null) {
            throw new BriefAnalysisFailure("BRIEF_IDENTITY_UNCLEAR",
                "We could not reliably read the title of one of these briefs. Choose whether the saved upload updates the current brief or replaces it.",
                false);
        }
        return choice == BriefIdentityChoice.SAME_BRIEF;
    }

    private java.util.Optional<String> documentTitle(BriefDocument document) {
        if (document.getDocumentTitle() != null && !document.getDocumentTitle().isBlank()) {
            return java.util.Optional.of(document.getDocumentTitle());
        }
        return titles.fromText(document.getRawText());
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
            pa.setNeedsReview(false);
            pa.setCreatedAt(applicationTime.now());
            pa.setUpdatedAt(applicationTime.now());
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
            .findByEventIdAndBriefVersionContradictionTrueAndStatusIn(
                eventId,
                List.of(
                    PlanningIssue.PlanningIssueStatus.OPEN,
                    PlanningIssue.PlanningIssueStatus.REOPENED,
                    PlanningIssue.PlanningIssueStatus.ESCALATED,
                    PlanningIssue.PlanningIssueStatus.ANSWERED));
        for (PlanningIssue issue : staleIssues) {
            issue.setStatus(PlanningIssue.PlanningIssueStatus.DISMISSED);
            issue.setReason("Superseded by a newer brief source; retained for history.");
            planningIssueRepository.save(issue);
        }
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { throw new IllegalStateException("Could not serialize brief analysis", e); }
    }
}
