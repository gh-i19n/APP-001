package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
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

    private final CorporateEventPlanPort planPort;
    private final ApprovalRepository approvalRepository;
    private final EventRepository eventRepository;
    private final ApplicationTime applicationTime;

    @Transactional
    public void requireEditableEvent(UUID eventId) {
        Event event = eventRepository.findByIdForUpdate(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        if (event.isConceptLocked()) {
            throw new IllegalStateException(
                "The concept is client-approved and locked. Reopen it for amendment to make changes.");
        }
        boolean awaitingClient = approvalRepository
            .findByEventIdAndSubjectTypeAndStatus(
                eventId, ApprovalSubjectType.EVENT_PLAN, ApprovalStatus.SENT)
            .stream()
            .anyMatch(approval -> !approval.isExpired(applicationTime.now()));
        if (awaitingClient) {
            throw new IllegalStateException(
                "The Concept is with the client. Withdraw the approval request before making changes.");
        }
    }

    @Transactional
    public void requireEditablePlan(UUID planId) {
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        requireEditableEvent(plan.getEventId());
    }

    /** Serializes a client decision with Concept edits and dispatch. */
    @Transactional
    public void lockConceptEvent(UUID eventId) {
        eventRepository.findByIdForUpdate(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
    }
}
