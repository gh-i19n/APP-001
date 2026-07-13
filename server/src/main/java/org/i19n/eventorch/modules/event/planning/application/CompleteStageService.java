package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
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
    private final ApprovalService approvalService;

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
            if (!approvalService.hasApprovedApproval(event.getId(), ApprovalSubjectType.EVENT_PLAN)) {
                unmet.add("Client approval of the event plan");
            }

            if (!unmet.isEmpty()) {
                throw new StageGateBlockedException(unmet);
            }
        }

        return eventService.completeStage(idOrSlug, stage);
    }
}
