package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * The single edit guard for records that form the client-approved Concept
 * baseline. Every application service that mutates Concept content delegates
 * here so a locked package cannot silently diverge from what the client signed.
 */
@Service
@RequiredArgsConstructor
public class ConceptBaselineService {

    private final EventCollaborationPort eventPort;
    private final CorporateEventPlanPort planPort;

    @Transactional(readOnly = true)
    public void requireEditableEvent(UUID eventId) {
        Event event = eventPort.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        if (event.isConceptLocked()) {
            throw new IllegalStateException(
                "The concept is client-approved and locked. Reopen it for amendment to make changes.");
        }
    }

    @Transactional(readOnly = true)
    public void requireEditablePlan(UUID planId) {
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        requireEditableEvent(plan.getEventId());
    }
}
