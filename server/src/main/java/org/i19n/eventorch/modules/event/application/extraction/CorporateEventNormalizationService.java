package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannerAssumptionRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningBriefRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class CorporateEventNormalizationService {

    private final CorporateEventAIPort aiPort;
    private final PlanningBriefRepository briefRepository;
    private final CorporateEventPlanRepository planRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final BriefExtractionService extractionService;
    private final EventClassificationService classificationService;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public CorporateEventNormalization normalizeBrief(UUID briefId) {
        PlanningBrief brief = briefRepository.findById(briefId)
            .orElseThrow(() -> new IllegalArgumentException("Brief not found: " + briefId));

        CorporateEventPlan plan = planRepository.findByBriefId(briefId)
            .orElseThrow(() -> new IllegalStateException(
                "No plan exists for brief " + briefId + ". Run classification first."));

        BriefExtractionResult extraction = extractionService.getExtractionData(briefId);
        CorporateEventClassification classification = classificationService.classifyBrief(briefId);

        if (!classification.isCorporateEvent()) {
            return CorporateEventNormalization.empty();
        }

        CorporateEventAIPort.NormalizationPrompt prompt =
            new CorporateEventAIPort.NormalizationPrompt(
                brief.getRawText(), extraction, classification);

        CorporateEventNormalization normalization = aiPort.normalize(prompt);

        if (normalization.overallConfidence() == null
            || normalization.overallConfidence().compareTo(BigDecimal.ZERO) == 0) {
            normalization = deterministicNormalization(brief, extraction, classification);
        }

        plan.setNormalizedSchemaJson(serialize(normalization));
        plan.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        plan.setUpdatedAt(Instant.now());
        planRepository.save(plan);

        persistAssumptions(plan.getId(), normalization.assumptions());
        persistMissingFields(plan.getId(), normalization.missingFields());

        brief.setStatus(EventPlanStatus.NEEDS_PLANNER_REVIEW);
        brief.setUpdatedAt(Instant.now());
        briefRepository.save(brief);

        return normalization;
    }

    @Transactional
    public MissingFieldDetection detectMissingFields(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

        CorporateEventNormalization normalization = deserialize(
            plan.getNormalizedSchemaJson(), CorporateEventNormalization.class);
        if (normalization == null) {
            return MissingFieldDetection.empty();
        }

        CorporateEventAIPort.MissingFieldPrompt prompt =
            new CorporateEventAIPort.MissingFieldPrompt(normalization);

        MissingFieldDetection detection = aiPort.detectMissingFields(prompt);

        refreshMissingFields(planId, detection);

        return detection;
    }

    public CorporateEventNormalization getNormalization(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || plan.getNormalizedSchemaJson() == null) return null;
        return deserialize(plan.getNormalizedSchemaJson(), CorporateEventNormalization.class);
    }

    public List<MissingField> getMissingFields(UUID planId) {
        return missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
    }

    public List<PlannerAssumption> getAssumptions(UUID planId) {
        return assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId);
    }

    @Transactional
    public void updateField(UUID planId, String fieldPath, String resolvedValue) {
        List<MissingField> fields = missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
        fields.stream()
            .filter(f -> f.getFieldPath().equals(fieldPath)
                && f.getStatus() == MissingField.MissingFieldStatus.OPEN)
            .findFirst()
            .ifPresent(f -> {
                f.setResolvedValue(resolvedValue);
                f.setStatus(MissingField.MissingFieldStatus.RESOLVED);
                f.setUpdatedAt(Instant.now());
                missingFieldRepository.save(f);
            });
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

    private void persistMissingFields(UUID planId,
                                       List<CorporateEventNormalization.MissingFieldItem> items) {
        missingFieldRepository.deleteByPlanId(planId);
        for (CorporateEventNormalization.MissingFieldItem item : items) {
            MissingField mf = new MissingField();
            mf.setId(UUID.randomUUID());
            mf.setPlanId(planId);
            mf.setFieldPath(item.fieldPath());
            mf.setPhase(parsePhase(item.phase()));
            mf.setSeverity(parseSeverity(item.severity()));
            mf.setQuestion(item.question());
            mf.setStatus(MissingField.MissingFieldStatus.OPEN);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private void refreshMissingFields(UUID planId, MissingFieldDetection detection) {
        missingFieldRepository.deleteByPlanId(planId);
        for (MissingFieldDetection.MissingFieldEntry entry : detection.missingFields()) {
            MissingField mf = new MissingField();
            mf.setId(UUID.randomUUID());
            mf.setPlanId(planId);
            mf.setFieldPath(entry.fieldPath());
            mf.setPhase(parsePhase(entry.phase()));
            mf.setSeverity(parseSeverity(entry.severity()));
            mf.setQuestion(entry.question());
            mf.setStatus(MissingField.MissingFieldStatus.OPEN);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private CorporateEventNormalization deterministicNormalization(
        PlanningBrief brief,
        BriefExtractionResult extraction,
        CorporateEventClassification classification
    ) {
        List<CorporateEventNormalization.MissingFieldItem> missingFields = List.of();
        if (extraction.eventName() == null || extraction.eventName().isBlank()) {
            missingFields = List.of(
                new CorporateEventNormalization.MissingFieldItem(
                    "eventIdentity.eventName", "PLANNING", "CRITICAL",
                    "What is the name of this corporate event?"),
                new CorporateEventNormalization.MissingFieldItem(
                    "audience.expectedAttendance", "PLANNING", "HIGH",
                    "How many attendees are expected?"),
                new CorporateEventNormalization.MissingFieldItem(
                    "objectives.primaryObjective", "PLANNING", "HIGH",
                    "What is the primary objective or purpose of this event?"),
                new CorporateEventNormalization.MissingFieldItem(
                    "eventIdentity.dates", "PLANNING", "CRITICAL",
                    "When will this event take place?")
            );
        }
        return new CorporateEventNormalization(
            new CorporateEventNormalization.EventIdentity(
                extraction.eventName(), extraction.hostOrganisation(),
                null, null, "CORPORATE_EVENT", null),
            null,
            new CorporateEventNormalization.Audience(null, null, null, null, null, null),
            List.of(),
            null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), missingFields,
            List.of("Please provide more details about your corporate event to improve the plan."),
            List.of(), BigDecimal.ZERO
        );
    }

    private PhaseScope parsePhase(String phase) {
        if (phase == null) return PhaseScope.PLANNING;
        try { return PhaseScope.valueOf(phase.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return PhaseScope.PLANNING; }
    }

    private MissingFieldSeverity parseSeverity(String severity) {
        if (severity == null) return MissingFieldSeverity.MEDIUM;
        try { return MissingFieldSeverity.valueOf(severity.trim().toUpperCase()); }
        catch (IllegalArgumentException e) { return MissingFieldSeverity.MEDIUM; }
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "{}"; }
    }

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }
}
