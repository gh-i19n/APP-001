package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Owns the single governed transition from an executable Coordination plan to
 * Control. Baselining and lifecycle transition are deliberately kept in one
 * transaction so a planner cannot enter Control against an unapproved plan.
 */
@Service
@RequiredArgsConstructor
public class CoordinationControlHandoverService {

    private final EventService eventService;
    private final BaselineCoordinationService baselineService;
    private final CompleteStageService completeStageService;
    private final CoordinationCommercialQueryService queryService;

    /**
     * Freezes the current ready plan, completes Coordination, and starts
     * Control. Repeating the command after a completed handover only ensures
     * Control is active; it never creates a second baseline.
     */
    @Transactional
    public Event handover(String eventIdOrSlug) {
        Event event = eventService.findEventByIdOrSlug(eventIdOrSlug);
        if (event.getStageStatus(EventStage.COORDINATION) != StageStatus.COMPLETE) {
            baselineService.baseline(eventIdOrSlug);
            event = completeStageService.completeStage(eventIdOrSlug, EventStage.COORDINATION);
        } else {
            var workspace = queryService.getWorkspace(eventIdOrSlug);
            if (workspace.coordinationPlan() == null
                || workspace.coordinationPlan().getStatus() != CoordinationPlanStatus.BASELINED
                || workspace.coordinationPlan().getLatestBaselineVersion() < 1) {
                throw new IllegalStateException(
                    "Coordination cannot enter Control without an approved baseline.");
            }
        }
        if (event.getStageStatus(EventStage.CONTROL) == StageStatus.NOT_STARTED) {
            event = eventService.startStage(eventIdOrSlug, EventStage.CONTROL);
        }
        return event;
    }
}
