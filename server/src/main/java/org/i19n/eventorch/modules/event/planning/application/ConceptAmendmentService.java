package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Governs the concept baseline: locking it when the client approves the
 * concept, and the explicit, audited reopen-for-amendment that a planner must
 * use to change what the client already signed off on. Editing the
 * Understanding of the Brief in place is blocked while locked
 * ({@link org.i19n.eventorch.modules.event.planning.domain.model.Event#isConceptLocked()});
 * reopening returns it to an editable state and requires re-approval before it
 * locks again. Mirrors the budget's reopen → amend → re-approve → re-lock
 * pattern for the concept.
 */
@Service
@RequiredArgsConstructor
public class ConceptAmendmentService {

    private final ApplicationTime applicationTime;

    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;
    private final ConceptInternalReviewService conceptInternalReviewService;
    private final EventImpactService eventImpactService;
    private final ObjectMapper jsonMapper = JsonMapper.builder().build();

    /** The event-scoped activity type for the concept baseline. */
    static final String CONCEPT_ENTITY = "CONCEPT";

    /**
     * Locks the concept baseline when the client approves the concept.
     * Idempotent — re-approval of an already-locked concept keeps the earliest
     * lock instant. Invoked by {@link ConceptLockOnApprovalListener}.
     */
    @Transactional
    public void lockOnApproval(UUID eventId) {
        Event event = eventPort.findEventById(eventId).orElse(null);
        if (event == null || event.isConceptLocked()) {
            return;
        }
        event.setConceptLockedAt(applicationTime.now());
        Event saved = eventPort.saveEvent(event);
        collaborationService.trackActivity(
            saved.getOrganizationId(), saved.getId(), "CONCEPT_LOCKED",
            CONCEPT_ENTITY, saved.getId(), null,
            "Concept approved by the client and locked as the baseline", null);
    }

    /**
     * Reopens a client-approved concept for amendment so the team can add a
     * revised source brief. The concept must be re-approved by the client
     * (which re-locks it) before the Concept
     * stage can be completed, and re-reviewed internally before it can be
     * re-sent. A reason is required and the current Coordination impact is
     * captured alongside it, both in the activity audit trail — this closes
     * the "reopen captures no reason or impact" gap against standard
     * change-control practice.
     */
    @Transactional
    public Event reopenForAmendment(String eventIdOrSlug, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("A reason is required to reopen the concept.");
        }
        Event event = requireEvent(eventIdOrSlug);
        if (!event.isConceptLocked()) {
            throw new IllegalArgumentException(
                "The concept is not locked; there is nothing to reopen.");
        }
        EventImpactService.ConceptReopenImpact impact = eventImpactService.reopenImpactSummary(event.getId());
        event.setConceptLockedAt(null);
        event.reopenConceptStage();
        Event saved = eventPort.saveEvent(event);
        conceptInternalReviewService.supersedeOnReopen(saved.getId());

        Map<String, Object> details = new LinkedHashMap<>();
        details.put("reason", reason);
        details.put("servicesInSourcingOrLater", impact.servicesInSourcingOrLater());
        details.put("servicesCommittedOrBeyond", impact.servicesCommittedOrBeyond());
        details.put("committedTotal", impact.committedTotal());
        details.put("capabilitiesInProgress", impact.capabilitiesInProgress());

        collaborationService.trackActivity(
            saved.getOrganizationId(), saved.getId(), "CONCEPT_REOPENED",
            CONCEPT_ENTITY, saved.getId(), tenantContext.getUserId(),
            "Concept reopened for amendment — re-approval required before completing Concept",
            jsonMapper.writeValueAsString(details));
        return saved;
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }
}
