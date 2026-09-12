package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Verifies the Coordination exit uses one idempotent lifecycle transaction. */
@ExtendWith(MockitoExtension.class)
class CoordinationControlHandoverServiceTest {

    @Mock private EventService eventService;
    @Mock private BaselineCoordinationService baselineService;
    @Mock private CompleteStageService completeStageService;
    @InjectMocks private CoordinationControlHandoverService service;

    @Test
    void baselinesCompletesCoordinationAndStartsControl() {
        Event before = event(StageStatus.IN_PROGRESS, StageStatus.NOT_STARTED);
        Event completed = event(StageStatus.COMPLETE, StageStatus.NOT_STARTED);
        Event controlStarted = event(StageStatus.COMPLETE, StageStatus.IN_PROGRESS);
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(before);
        when(completeStageService.completeStage("event-1", EventStage.COORDINATION))
            .thenReturn(completed);
        when(eventService.startStage("event-1", EventStage.CONTROL)).thenReturn(controlStarted);

        service.handover("event-1");

        verify(baselineService).baseline("event-1");
        verify(completeStageService).completeStage("event-1", EventStage.COORDINATION);
        verify(eventService).startStage("event-1", EventStage.CONTROL);
    }

    @Test
    void retryDoesNotCreateAnotherBaselineAfterCoordinationCompleted() {
        Event handedOver = event(StageStatus.COMPLETE, StageStatus.IN_PROGRESS);
        when(eventService.findEventByIdOrSlug("event-1")).thenReturn(handedOver);

        service.handover("event-1");

        verify(baselineService, never()).baseline(anyString());
        verify(completeStageService, never()).completeStage(anyString(), org.mockito.ArgumentMatchers.any());
        verify(eventService, never()).startStage(anyString(), org.mockito.ArgumentMatchers.any());
    }

    private Event event(StageStatus coordination, StageStatus control) {
        Event event = new Event();
        event.setCoordinationStageStatus(coordination);
        event.setControlStageStatus(control);
        return event;
    }
}
