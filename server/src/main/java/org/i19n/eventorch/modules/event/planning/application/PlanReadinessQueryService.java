package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanReadinessQueryService {

    private final CorporateEventPlanRepository planRepository;

    public record PhaseScore(int score, String label) {}
    public record ReadinessScores(PhaseScore planning, PhaseScore coordination, PhaseScore execution) {}

    public ReadinessScores getReadiness(UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId).orElse(null);
        if (plan == null) return null;
        return new ReadinessScores(
            phase(plan.getPlanningReadinessScore()),
            phase(plan.getCoordinationReadinessScore()),
            phase(plan.getExecutionReadinessScore())
        );
    }

    private PhaseScore phase(Integer score) {
        int s = score != null ? score : 0;
        String label;
        if (s < 40) label = "NOT_READY";
        else if (s < 70) label = "PARTIALLY_READY";
        else if (s < 90) label = "READY_WITH_MINOR_GAPS";
        else label = "READY";
        return new PhaseScore(s, label);
    }
}
