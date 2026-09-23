package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.StageReadinessResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * Orchestrates stage-completion gating (ADR-014). Concept and Coordination
 * completion are backend-enforced against their canonical readiness engine
 * (StageReadinessService, itself a thin wrapper over PlanReadinessEvaluator)
 * so the same blockers shown in the UI gate the actual completion call —
 * without this, the readiness page is only advisory and a direct API call
 * could complete a stage with open blockers. Concept additionally requires
 * client approval, since that decision cannot appear as a readiness check
 * until after submission. Control/Culmination/Closeout have no canonical
 * engine yet (StageReadinessService reports evaluated=false for them) and
 * still pass through unchanged — extending enforcement to them is a later
 * slice, once each has a real readiness evaluator to delegate to.
 */
@Service
@RequiredArgsConstructor
public class CompleteStageService {

    private final EventService eventService;
    private final StageReadinessService stageReadinessService;
    private final CoordinationCommercialQueryService coordinationQueryService;

    @Transactional
    public Event completeStage(String idOrSlug, EventStage stage) {
        if (stage == EventStage.CONCEPT) {
            List<String> unmet = unmetBlockers(idOrSlug, stage);

            Event event = eventService.findEventByIdOrSlug(idOrSlug);
            // isConceptLocked() = the CURRENT concept is client-approved and not
            // reopened for amendment. Stricter than "has ever been approved":
            // a concept reopened after approval must be re-approved (which
            // re-locks it) before Concept can complete.
            if (!event.isConceptLocked()) {
                unmet.add("Client approval of the current event concept");
            }

            if (!unmet.isEmpty()) {
                throw new StageGateBlockedException(unmet);
            }
        } else if (stage == EventStage.COORDINATION) {
            List<String> unmet = unmetBlockers(idOrSlug, stage);
            var workspace = coordinationQueryService.getWorkspace(idOrSlug);
            if (workspace.coordinationPlan() == null
                || workspace.coordinationPlan().getStatus() != CoordinationPlanStatus.BASELINED
                || workspace.coordinationPlan().getLatestBaselineVersion() < 1) {
                unmet.add("Approved Coordination baseline");
            }
            if (!unmet.isEmpty()) {
                throw new StageGateBlockedException(unmet);
            }
        }

        return eventService.completeStage(idOrSlug, stage);
    }

    /** Collects the labels of every unmet BLOCKER-severity readiness check for the stage. */
    private List<String> unmetBlockers(String idOrSlug, EventStage stage) {
        List<String> unmet = new ArrayList<>();
        StageReadinessResponse readiness = stageReadinessService.evaluate(idOrSlug, stage);
        readiness.groups().stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.severity() == PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER)
            .filter(check -> !check.complete())
            .map(PlanningDashboardSnapshotResponse.ReadinessCheck::label)
            .forEach(unmet::add);
        return unmet;
    }
}
