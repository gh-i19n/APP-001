package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CoordinationReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBaselineVersion;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialBudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.NoSuchElementException;

/**
 * Owns the Coordination gate transaction: evaluate canonical readiness, freeze
 * the exact package/commercial snapshot, and advance both plan and budget
 * state.
 */
@Service
@RequiredArgsConstructor
public class BaselineCoordinationService {

    private final ApplicationTime applicationTime;

    private final CoordinationCommercialQueryService queryService;
    private final CoordinationReadinessEvaluator readinessEvaluator;
    private final EventRiskAnalysisService riskAnalysis;
    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    /**
     * Creates the next immutable baseline only when every canonical check passes.
     */
    @Transactional
    public BaselineResult baseline(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        riskAnalysis.analyze(eventIdOrSlug);
        CoordinationCommercialQueryService.Workspace workspace = queryService.getWorkspace(eventIdOrSlug);
        CoordinationReadinessEvaluator.Result readiness = readinessEvaluator.evaluate(workspace);
        if (!readiness.ready()) {
            String blockers = readiness.groups().stream()
                    .flatMap(group -> group.checks().stream())
                    .filter(check -> !check.complete())
                    .map(check -> check.label())
                    .reduce((left, right) -> left + ", " + right)
                    .orElse("Coordination readiness is incomplete");
            throw new IllegalStateException(
                    "Complete Coordination before baselining: " + blockers + ".");
        }
        CoordinationPlan plan = workspace.coordinationPlan();
        CommercialBudget budget = workspace.commercialBudget();
        if (plan == null || budget == null) {
            throw new IllegalStateException(
                    "Coordination plan and commercial budget must exist before baselining.");
        }
        int version = plan.getLatestBaselineVersion() + 1;
        CommercialBaselineVersion baseline = new CommercialBaselineVersion();
        baseline.setCoordinationPlanId(plan.getId());
        baseline.setCommercialBudgetId(budget.getId());
        baseline.setVersionNumber(version);
        baseline.setSnapshotJson(writeSnapshot(workspace));
        baseline.setBaselinedBy(tenantContext.getUserId());
        baseline.setBaselinedAt(applicationTime.now());
        CommercialBaselineVersion saved = commercialPort.saveBaselineVersion(baseline);

        plan.setLatestBaselineVersion(version);
        plan.setStatus(CoordinationPlanStatus.BASELINED);
        commercialPort.savePlan(plan);
        budget.setLatestBaselineVersion(version);
        budget.setStatus(CommercialBudgetStatus.BASELINED);
        commercialPort.saveBudget(budget);
        collaborationService.trackActivity(
                event.getOrganizationId(),
                event.getId(),
                "COORDINATION_BASELINED",
                "COORDINATION_PLAN",
                plan.getId(),
                tenantContext.getUserId(),
                "Coordination baseline v" + version + " established",
                null);
        return new BaselineResult(saved.getId(), version, saved.getBaselinedAt());
    }

    /** Serializes the same read model the planner reviewed at the gate. */
    private String writeSnapshot(CoordinationCommercialQueryService.Workspace workspace) {
        try {
            return objectMapper.writeValueAsString(workspace);
        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Failed to freeze the Coordination baseline snapshot.",
                    exception);
        }
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
                .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
                .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Public result identifying the immutable baseline just created. */
    public record BaselineResult(
            java.util.UUID baselineId,
            int version,
            Instant baselinedAt) {
    }
}
