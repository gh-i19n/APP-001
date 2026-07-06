package org.i19n.eventorch.modules.event.intake.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefAnalysis;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlannerAssumption;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefAnalysisRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlannerAssumptionRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class BriefAnalysisService {

    private final CorporateEventPlanRepository planRepository;
    private final BriefAnalysisRepository analysisRepository;
    private final PlannerAssumptionRepository assumptionRepository;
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

    public List<PlannerAssumption> getAssumptions(UUID planId) {
        return assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId);
    }

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }
}
