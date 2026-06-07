package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.MissingFieldDetection;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.planning.BriefAnalysis;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannerAssumptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class BriefAnalysisService {

    private final CorporateEventPlanRepository planRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final MissingFieldRepository missingFieldRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final CorporateEventAIPort aiPort;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public BriefAnalysis getAnalysis(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || plan.getAnalysisId() == null) return null;
        return analysisRepository.findById(plan.getAnalysisId()).orElse(null);
    }

    public CorporateEventNormalization getNormalization(UUID planId) {
        BriefAnalysis analysis = getAnalysis(planId);
        if (analysis == null || analysis.getNormalizationJson() == null) return null;
        return deserialize(analysis.getNormalizationJson(), CorporateEventNormalization.class);
    }

    public List<MissingField> getMissingFields(UUID planId) {
        return missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId);
    }

    public List<PlannerAssumption> getAssumptions(UUID planId) {
        return assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId);
    }

    @Transactional
    public MissingFieldDetection detectMissingFields(UUID planId) {
        CorporateEventNormalization normalization = getNormalization(planId);
        if (normalization == null) return MissingFieldDetection.empty();

        MissingFieldDetection detection = aiPort.detectMissingFields(
            new CorporateEventAIPort.MissingFieldPrompt(normalization));

        refreshMissingFields(planId, detection);
        return detection;
    }

    @Transactional
    public void updateField(UUID planId, String fieldPath, String resolvedValue) {
        missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId).stream()
            .filter(f -> f.getFieldPath().equals(fieldPath)
                && f.getStatus() != MissingField.MissingFieldStatus.RESOLVED
                && f.getStatus() != MissingField.MissingFieldStatus.DISMISSED)
            .findFirst()
            .ifPresent(f -> {
                f.setResolvedValue(resolvedValue);
                f.setStatus(MissingField.MissingFieldStatus.RESOLVED);
                f.setUpdatedAt(Instant.now());
                missingFieldRepository.save(f);
            });
    }

    private void refreshMissingFields(UUID planId, MissingFieldDetection detection) {
        Map<String, MissingField> existingByPath = new HashMap<>();
        for (MissingField field : missingFieldRepository.findByPlanIdOrderByPhaseAscSeverityAsc(planId)) {
            existingByPath.putIfAbsent(field.getFieldPath(), field);
        }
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
            copyAssignment(existingByPath.get(entry.fieldPath()), mf);
            mf.setCreatedAt(Instant.now());
            mf.setUpdatedAt(Instant.now());
            missingFieldRepository.save(mf);
        }
    }

    private void copyAssignment(MissingField source, MissingField target) {
        if (source == null) return;
        target.setAssignedTo(source.getAssignedTo());
        target.setAssignedBy(source.getAssignedBy());
        target.setAssignedAt(source.getAssignedAt());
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

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }
}
