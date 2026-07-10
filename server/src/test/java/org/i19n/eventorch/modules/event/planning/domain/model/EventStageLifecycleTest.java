package org.i19n.eventorch.modules.event.planning.domain.model;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EventStageLifecycleTest {

    @Test
    void newEventStartsWithAllStagesNotStartedAndConceptCurrent() {
        Event event = new Event();
        for (EventStage stage : EventStage.values()) {
            assertEquals(StageStatus.NOT_STARTED, event.getStageStatus(stage));
        }
        assertEquals(EventStage.CONCEPT, event.currentStage());
    }

    @Test
    void startingConceptActivatesLegacyPlanningPhase() {
        Event event = new Event();
        event.startStage(EventStage.CONCEPT);
        assertEquals(StageStatus.IN_PROGRESS, event.getStageStatus(EventStage.CONCEPT));
        assertEquals(PhaseStatus.ACTIVE, event.getPlanningPhaseStatus());
        assertEquals(EventStatus.PLANNING, event.getStatus());
    }

    @Test
    void markReadyRequiresInProgress() {
        Event event = new Event();
        assertThrows(InvalidTransitionException.class,
            () -> event.markStageReady(EventStage.CONCEPT));
        event.startStage(EventStage.CONCEPT);
        event.markStageReady(EventStage.CONCEPT);
        assertEquals(StageStatus.READY_FOR_GATE, event.getStageStatus(EventStage.CONCEPT));
    }

    @Test
    void completeRequiresStartedStage() {
        Event event = new Event();
        assertThrows(InvalidTransitionException.class,
            () -> event.completeStage(EventStage.CONCEPT));
    }

    @Test
    void completingCoordinationClosesLegacyPlanningPhase() {
        Event event = new Event();
        event.startStage(EventStage.CONCEPT);
        event.completeStage(EventStage.CONCEPT);
        assertEquals(PhaseStatus.ACTIVE, event.getPlanningPhaseStatus());

        event.startStage(EventStage.COORDINATION);
        event.completeStage(EventStage.COORDINATION);
        assertEquals(PhaseStatus.COMPLETED, event.getPlanningPhaseStatus());
        assertEquals(EventStage.CONTROL, event.currentStage());
    }

    @Test
    void startingControlLocksTheGraphViaLegacyCoordinationPhase() {
        Event event = new Event();
        event.startStage(EventStage.CONTROL);
        assertEquals(PhaseStatus.ACTIVE, event.getCoordinationPhaseStatus());
        assertTrue(event.isGraphLocked());
        assertEquals(EventStatus.COORDINATION, event.getStatus());
    }

    @Test
    void completingEveryStageDerivesCloseoutAndCompletedStatus() {
        Event event = new Event();
        for (EventStage stage : EventStage.values()) {
            event.startStage(stage);
            event.completeStage(stage);
        }
        assertEquals(EventStage.CLOSEOUT, event.currentStage());
        assertEquals(EventStatus.COMPLETED, event.getStatus());
    }

    @Test
    void completedStageCanBeReopened() {
        Event event = new Event();
        event.startStage(EventStage.CONCEPT);
        event.completeStage(EventStage.CONCEPT);
        event.startStage(EventStage.CONCEPT);
        assertEquals(StageStatus.IN_PROGRESS, event.getStageStatus(EventStage.CONCEPT));
        assertEquals(EventStage.CONCEPT, event.currentStage());
    }

}
