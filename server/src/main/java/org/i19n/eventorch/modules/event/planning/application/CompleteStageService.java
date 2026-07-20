package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.StageReadinessResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * Orchestrates stage-completion gating (ADR-014). Concept completion is
 * backend-enforced: the stage's readiness checks must pass AND the client
 * must have approved the event plan. Other stages currently pass through
 * unchanged — extending backend enforcement to them is a later slice.
 */
@Service
@RequiredArgsConstructor
public class CompleteStageService {

    private final EventService eventService;
    private final StageReadinessService stageReadinessService;

    @Transactional
    public Event completeStage(String idOrSlug, EventStage stage) {
        if (stage == EventStage.CONCEPT) {
            List<String> unmet = new ArrayList<>();

            StageReadinessResponse readiness = stageReadinessService.evaluate(idOrSlug, stage);
            readiness.groups().stream()
                .flatMap(group -> group.checks().stream())
                .filter(check -> check.severity() == PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER)
                .filter(check -> !check.complete())
                .map(PlanningDashboardSnapshotResponse.ReadinessCheck::label)
                .forEach(unmet::add);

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
        }

        return eventService.completeStage(idOrSlug, stage);
    }
}
