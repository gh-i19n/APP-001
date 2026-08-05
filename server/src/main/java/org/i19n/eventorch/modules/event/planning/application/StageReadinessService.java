package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.CoordinationReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.StageReadinessResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Gate readiness per lifecycle stage (ADR-014). Every evaluated stage
 * delegates to the canonical {@code PlanReadinessEvaluator} output through the
 * dashboard snapshot — never a parallel formula. Stages without a canonical
 * engine yet report {@code evaluated=false}; their gates are manual.
 */
@Service
@RequiredArgsConstructor
public class StageReadinessService {

    private static final String CONCEPT_GROUP_CODE = "PLAN_FOUNDATION";

    private final EventService eventService;
    private final PlanningDashboardSnapshotService snapshotService;
    private final CoordinationCommercialQueryService commercialQueryService;
    private final CoordinationReadinessEvaluator coordinationReadinessEvaluator;

    @Transactional(readOnly = true)
    public StageReadinessResponse evaluate(String idOrSlug, EventStage stage) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        StageStatus status = event.getStageStatus(stage);
        return switch (stage) {
            case CONCEPT      -> conceptReadiness(event, status);
            case COORDINATION -> coordinationReadiness(event, status);
            case CONTROL, CULMINATION, CLOSEOUT ->
                new StageReadinessResponse(stage, status, false, false, List.of());
        };
    }

    /**
     * Canonical pre-submission gate. It is exactly Concept readiness with the
     * client-decision check omitted because that decision cannot exist until
     * after submission; no second readiness formula is maintained here.
     */
    @Transactional(readOnly = true)
    public List<String> conceptSubmissionBlockers(UUID eventId) {
        return evaluate(eventId.toString(), EventStage.CONCEPT).groups().stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.severity() == PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER)
            .filter(check -> !check.complete())
            .filter(check -> !"EVENT_PLAN_APPROVED".equals(check.code()))
            .map(PlanningDashboardSnapshotResponse.ReadinessCheck::label)
            .toList();
    }

    /** Concept readiness is the canonical PLAN_FOUNDATION group: brief confirmed, Big Idea approved, core details. */
    private StageReadinessResponse conceptReadiness(Event event, StageStatus status) {
        var handover = handover(event);
        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups = handover.groups().stream()
            .filter(group -> CONCEPT_GROUP_CODE.equals(group.code()))
            .toList();
        boolean ready = groups.stream()
            .flatMap(group -> group.checks().stream())
            .filter(check -> check.severity() == PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER)
            .allMatch(PlanningDashboardSnapshotResponse.ReadinessCheck::complete);
        return new StageReadinessResponse(EventStage.CONCEPT, status, true, ready, groups);
    }

    /** Coordination readiness is the full canonical handover evaluation. */
    private StageReadinessResponse coordinationReadiness(Event event, StageStatus status) {
        var readiness = coordinationReadinessEvaluator.evaluate(
            commercialQueryService.getWorkspace(event.getId().toString()));
        return new StageReadinessResponse(
            EventStage.COORDINATION, status, true, readiness.ready(), readiness.groups());
    }

    private PlanningDashboardSnapshotResponse.CoordinationHandover handover(Event event) {
        return snapshotService.getByEventId(event.getId()).coordinationHandover();
    }

}
