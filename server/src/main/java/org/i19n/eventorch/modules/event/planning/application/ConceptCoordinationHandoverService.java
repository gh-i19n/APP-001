package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Completes the client-owned Concept gate and opens Coordination after an
 * approval locks the baseline. Keeping this orchestration behind the approval
 * event means a page redesign cannot accidentally remove the handoff again.
 */
@Service
@RequiredArgsConstructor
public class ConceptCoordinationHandoverService {

    private final EventService eventService;
    private final CompleteStageService completeStageService;
    private final CoordinationInitializationService initializationService;

    /**
     * Advances the lifecycle and initializes Coordination idempotently. A
     * repeated approval decision leaves already-created records untouched.
     */
    @Transactional
    public void handOffApprovedConcept(UUID eventId) {
        String eventIdValue = eventId.toString();
        Event event = eventService.findEventByIdOrSlug(eventIdValue);
        if (!event.isConceptLocked()) {
            throw new IllegalStateException(
                "The Concept baseline must be locked before Coordination can start.");
        }
        if (event.getStageStatus(EventStage.CONCEPT) != StageStatus.COMPLETE) {
            event = completeStageService.completeStage(eventIdValue, EventStage.CONCEPT);
        }
        if (event.getStageStatus(EventStage.COORDINATION) == StageStatus.NOT_STARTED) {
            event = eventService.startStage(eventIdValue, EventStage.COORDINATION);
        }
        initializationService.initialize(event);
    }
}
