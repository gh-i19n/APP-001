package org.i19n.eventorch.modules.event.intake.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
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
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.EventProjectionService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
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

    private final BriefDocumentRepository documentRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final BriefUnderstandingService briefUnderstandingService;
    private final org.i19n.eventorch.modules.event.intake.application.BriefReplacementService replacements;
    private final org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository metadataRepository;
    private final EventProjectionService eventProjectionService;
    private final PlanningIssueRepository planningIssueRepository;
    private final PlanningIssueAnswerSchemaFactory planningIssueAnswerSchemaFactory;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /** The uploaded file's bytes, present only when the brief was submitted with a file. */
    public record UploadedFile(String filename, String contentType, byte[] content) {}

    @Transactional
    public void publish(UUID documentId, UUID userId,
        BriefAnalysisPipeline.BriefAnalysisResult result) {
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
        analysis.setStartedAt(Instant.now());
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


        if (normalization != null && normalization.eventIdentity() != null
            && normalization.eventIdentity().eventName() != null
            && !normalization.eventIdentity().eventName().isBlank()) {
            plan.setEventName(normalization.eventIdentity().eventName().trim());
        }

        planRepository.save(plan);

        CorporateEventNormalization previous=briefUnderstandingService.currentDraftNormalization(plan.getId()).orElse(null);
        if(previous!=null) plan.setBigIdeaJson(null);
        boolean firstIngest=previous==null || !BriefFactCompiler.reviewable(previous);
        Event event=eventRepository.findById(eventId).orElseThrow();
        if(event.isGraphLocked()) throw new IllegalStateException("This event is locked.");
        clearStaleBriefContradictions(eventId);
        // Reconciliation compares against the accepted Understanding, never an independent event guess.
        if(!firstIngest) eventProjectionService.synchronize(event,previous);
        var projection=eventProjectionService.apply(event,result.extractedFields(),
            firstIngest?EventProjectionService.ProjectionMode.AUTHORITATIVE:EventProjectionService.ProjectionMode.RECONCILE,
            EventProjectionService.ProjectionContext.RE_INGEST_DRIFT);
        projection.updatedMetadata().forEach(m->m.setSourceBriefId(documentId));
        metadataRepository.saveAll(projection.updatedMetadata());
        var conflictPaths=projection.newIssues().stream().map(PlanningIssue::getFieldPath)
            .map(path->BriefFactCompiler.PATHS.getOrDefault(path,path)).collect(Collectors.toSet());
        var accepted=replacements.stage(eventId,documentId,previous,normalization,conflictPaths);
        briefUnderstandingService.createOrReplaceDraft(plan.getId(),eventId,documentId,accepted,userId);
        plan.setEventName(accepted.eventIdentity()==null?null:accepted.eventIdentity().eventName());
        planRepository.save(plan);
        eventProjectionService.synchronize(event,accepted);
        eventRepository.save(event);
        persistAssumptions(plan.getId(),result.assumptions());
        for(var issue:newProjectionIssues(projection.newIssues(),eventId)) {
            planningIssueAnswerSchemaFactory.applyTo(issue);
            planningIssueRepository.save(issue);
        }
        briefUnderstandingService.appendConflictContradictions(plan.getId(),projection.newIssues());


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
        List<PlanningIssue> staleIssues = new ArrayList<>();
        for (var status : List.of(PlanningIssue.PlanningIssueStatus.OPEN, PlanningIssue.PlanningIssueStatus.REOPENED,
                PlanningIssue.PlanningIssueStatus.ESCALATED, PlanningIssue.PlanningIssueStatus.ANSWERED)) {
            staleIssues.addAll(planningIssueRepository.findByEventIdAndSourceAndStatusAndResolutionItemType(
                eventId,PlanningIssue.PlanningIssueSource.AI_INFERRED,status,ResolutionItemType.CONFLICTING_INFORMATION));
        }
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
