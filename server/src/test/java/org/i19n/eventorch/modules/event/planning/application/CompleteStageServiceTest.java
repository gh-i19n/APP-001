package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.StageReadinessResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompleteStageServiceTest {

    @Mock
    private EventService eventService;

    @Mock
    private StageReadinessService stageReadinessService;

    /** Added to CompleteStageService in 4dbb6a23 for the Coordination baseline gate. */
    @Mock
    private CoordinationCommercialQueryService coordinationQueryService;

    @InjectMocks
    private CompleteStageService completeStageService;

    private StageReadinessResponse readyResponse() {
        PlanningDashboardSnapshotResponse.ReadinessCheck completeCheck =
            new PlanningDashboardSnapshotResponse.ReadinessCheck(
                "BRIEF_CONFIRMED", "PLAN_FOUNDATION", "Brief Understanding confirmed", "detail",
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER, true, List.of(), null
            );
        PlanningDashboardSnapshotResponse.ReadinessGroup group =
            new PlanningDashboardSnapshotResponse.ReadinessGroup("PLAN_FOUNDATION", "Plan foundation", List.of(completeCheck));
        return new StageReadinessResponse(EventStage.CONCEPT, StageStatus.IN_PROGRESS, true, true, List.of(group));
    }

    private StageReadinessResponse notReadyResponse() {
        PlanningDashboardSnapshotResponse.ReadinessCheck incompleteCheck =
            new PlanningDashboardSnapshotResponse.ReadinessCheck(
                "BRIEF_CONFIRMED", "PLAN_FOUNDATION", "Brief Understanding confirmed", "detail",
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER, false, List.of(), null
            );
        PlanningDashboardSnapshotResponse.ReadinessGroup group =
            new PlanningDashboardSnapshotResponse.ReadinessGroup("PLAN_FOUNDATION", "Plan foundation", List.of(incompleteCheck));
        return new StageReadinessResponse(EventStage.CONCEPT, StageStatus.IN_PROGRESS, true, false, List.of(group));
    }

    /**
     * Stubs a Coordination workspace whose plan is baselined, so the
     * "Approved Coordination baseline" gate (4dbb6a23) is met and each test
     * stays focused on the readiness checks it is about.
     */
    private void givenBaselinedCoordinationPlan() {
        CoordinationPlan plan = mock(CoordinationPlan.class);
        when(plan.getStatus()).thenReturn(CoordinationPlanStatus.BASELINED);
        when(plan.getLatestBaselineVersion()).thenReturn(1);
        CoordinationCommercialQueryService.Workspace workspace =
            mock(CoordinationCommercialQueryService.Workspace.class);
        when(workspace.coordinationPlan()).thenReturn(plan);
        when(coordinationQueryService.getWorkspace("event-1")).thenReturn(workspace);
    }

    private StageReadinessResponse coordinationReadyResponse() {
        PlanningDashboardSnapshotResponse.ReadinessCheck completeCheck =
            new PlanningDashboardSnapshotResponse.ReadinessCheck(
                "CRITICAL_SERVICES_BUDGETED", "COMMERCIAL_BASELINE", "Critical services budgeted", "detail",
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER, true, List.of(), null
            );
        PlanningDashboardSnapshotResponse.ReadinessGroup group =
            new PlanningDashboardSnapshotResponse.ReadinessGroup("COMMERCIAL_BASELINE", "Commercial baseline", List.of(completeCheck));
        return new StageReadinessResponse(EventStage.COORDINATION, StageStatus.IN_PROGRESS, true, true, List.of(group));
    }

    private StageReadinessResponse coordinationNotReadyResponse() {
        PlanningDashboardSnapshotResponse.ReadinessCheck incompleteCheck =
            new PlanningDashboardSnapshotResponse.ReadinessCheck(
                "CRITICAL_SERVICES_BUDGETED", "COMMERCIAL_BASELINE", "Critical services budgeted", "detail",
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER, false, List.of(), null
            );
        PlanningDashboardSnapshotResponse.ReadinessGroup group =
            new PlanningDashboardSnapshotResponse.ReadinessGroup("COMMERCIAL_BASELINE", "Commercial baseline", List.of(incompleteCheck));
        return new StageReadinessResponse(EventStage.COORDINATION, StageStatus.IN_PROGRESS, true, false, List.of(group));
    }

    @Test
    void completingConceptWhoseConceptIsNotLockedThrows() {
        Event event = mock(Event.class);
        when(event.isConceptLocked()).thenReturn(false);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(readyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);

        assertThatThrownBy(() -> completeStageService.completeStage("event-1", EventStage.CONCEPT))
            .isInstanceOf(StageGateBlockedException.class)
            .satisfies(ex -> assertThat(((StageGateBlockedException) ex).getUnmetRequirements())
                .contains("Client approval of the current event concept"));

        verify(eventService, never()).completeStage(anyString(), any(EventStage.class));
    }

    @Test
    void completingConceptWithUnmetReadinessThrowsWithLabels() {
        Event event = mock(Event.class);
        when(event.isConceptLocked()).thenReturn(false);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(notReadyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);

        assertThatThrownBy(() -> completeStageService.completeStage("event-1", EventStage.CONCEPT))
            .isInstanceOf(StageGateBlockedException.class)
            .satisfies(ex -> assertThat(((StageGateBlockedException) ex).getUnmetRequirements())
                .contains("Brief Understanding confirmed", "Client approval of the current event concept"));

        verify(eventService, never()).completeStage(anyString(), any(EventStage.class));
    }

    @Test
    void completingConceptWithReadinessAndLockedConceptDelegates() {
        Event event = mock(Event.class);
        when(event.isConceptLocked()).thenReturn(true);
        Event completedEvent = mock(Event.class);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(readyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);
        when(eventService.completeStage("event-1", EventStage.CONCEPT)).thenReturn(completedEvent);

        Event result = completeStageService.completeStage("event-1", EventStage.CONCEPT);

        assertThat(result).isEqualTo(completedEvent);
        verify(eventService).completeStage("event-1", EventStage.CONCEPT);
    }

    @Test
    void completingCoordinationWithUnmetReadinessThrowsWithLabels() {
        when(stageReadinessService.evaluate("event-1", EventStage.COORDINATION))
            .thenReturn(coordinationNotReadyResponse());
        givenBaselinedCoordinationPlan();

        assertThatThrownBy(() -> completeStageService.completeStage("event-1", EventStage.COORDINATION))
            .isInstanceOf(StageGateBlockedException.class)
            .satisfies(ex -> assertThat(((StageGateBlockedException) ex).getUnmetRequirements())
                .contains("Critical services budgeted"));

        verify(eventService, never()).completeStage(anyString(), any(EventStage.class));
    }

    @Test
    void completingCoordinationWithReadinessDelegates() {
        Event completedEvent = mock(Event.class);
        when(stageReadinessService.evaluate("event-1", EventStage.COORDINATION))
            .thenReturn(coordinationReadyResponse());
        givenBaselinedCoordinationPlan();
        when(eventService.completeStage("event-1", EventStage.COORDINATION)).thenReturn(completedEvent);

        Event result = completeStageService.completeStage("event-1", EventStage.COORDINATION);

        assertThat(result).isEqualTo(completedEvent);
        verify(eventService).completeStage("event-1", EventStage.COORDINATION);
    }

    @Test
    void completingControlPassesThroughWithoutReadinessChecks() {
        Event completedEvent = mock(Event.class);
        when(eventService.completeStage("event-1", EventStage.CONTROL)).thenReturn(completedEvent);

        Event result = completeStageService.completeStage("event-1", EventStage.CONTROL);

        assertThat(result).isEqualTo(completedEvent);
        verify(stageReadinessService, never()).evaluate(anyString(), any(EventStage.class));
        verify(eventService).completeStage("event-1", EventStage.CONTROL);
    }
}
