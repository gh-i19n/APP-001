package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.exception.StageGateBlockedException;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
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
import java.util.UUID;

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

    @Mock
    private ApprovalService approvalService;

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

    @Test
    void completingConceptWithoutApprovedEventPlanApprovalThrows() {
        UUID eventId = UUID.randomUUID();
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(eventId);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(readyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);
        when(approvalService.hasApprovedApproval(eventId, ApprovalSubjectType.EVENT_PLAN)).thenReturn(false);

        assertThatThrownBy(() -> completeStageService.completeStage("event-1", EventStage.CONCEPT))
            .isInstanceOf(StageGateBlockedException.class)
            .satisfies(ex -> assertThat(((StageGateBlockedException) ex).getUnmetRequirements())
                .contains("Client approval of the event plan"));

        verify(eventService, never()).completeStage(anyString(), any(EventStage.class));
    }

    @Test
    void completingConceptWithUnmetReadinessThrowsWithLabels() {
        UUID eventId = UUID.randomUUID();
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(eventId);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(notReadyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);
        when(approvalService.hasApprovedApproval(eventId, ApprovalSubjectType.EVENT_PLAN)).thenReturn(false);

        assertThatThrownBy(() -> completeStageService.completeStage("event-1", EventStage.CONCEPT))
            .isInstanceOf(StageGateBlockedException.class)
            .satisfies(ex -> assertThat(((StageGateBlockedException) ex).getUnmetRequirements())
                .contains("Brief Understanding confirmed", "Client approval of the event plan"));

        verify(eventService, never()).completeStage(anyString(), any(EventStage.class));
    }

    @Test
    void completingConceptWithReadinessAndApprovalDelegates() {
        UUID eventId = UUID.randomUUID();
        Event event = mock(Event.class);
        when(event.getId()).thenReturn(eventId);
        Event completedEvent = mock(Event.class);

        when(stageReadinessService.evaluate("event-1", EventStage.CONCEPT)).thenReturn(readyResponse());
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(event);
        when(approvalService.hasApprovedApproval(eventId, ApprovalSubjectType.EVENT_PLAN)).thenReturn(true);
        when(eventService.completeStage("event-1", EventStage.CONCEPT)).thenReturn(completedEvent);

        Event result = completeStageService.completeStage("event-1", EventStage.CONCEPT);

        assertThat(result).isEqualTo(completedEvent);
        verify(eventService).completeStage("event-1", EventStage.CONCEPT);
    }

    @Test
    void completingNonConceptStagePassesThroughWithoutReadinessOrApprovalChecks() {
        Event completedEvent = mock(Event.class);
        when(eventService.completeStage("event-1", EventStage.COORDINATION)).thenReturn(completedEvent);

        Event result = completeStageService.completeStage("event-1", EventStage.COORDINATION);

        assertThat(result).isEqualTo(completedEvent);
        verify(stageReadinessService, never()).evaluate(anyString(), any(EventStage.class));
        verify(approvalService, never()).hasApprovedApproval(any(UUID.class), any(ApprovalSubjectType.class));
        verify(eventService).completeStage("event-1", EventStage.COORDINATION);
    }
}
