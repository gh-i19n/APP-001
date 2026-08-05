package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * After a client approves the concept, complete the Concept gate and open the
 * Coordination workspace (the "hand-off"). This is deliberately split from the
 * baseline lock ({@link ConceptLockOnApprovalListener}): it is a multi-step,
 * failure-prone orchestration — stage completion re-checks readiness, and
 * Coordination initialisation creates new records — and it must never be able
 * to roll back the lock. Running in its own transaction means a hand-off
 * failure leaves the concept locked (client approval honoured) and only this
 * step retriable.
 *
 * <p><strong>Tenant.</strong> The client approves through a tokenised email
 * link, so the triggering request carries no organization — an authenticated
 * member never made it. The hand-off, however, calls organization-scoped
 * services (event lookup, readiness evaluation, stage transitions). We resolve
 * the organization from the event itself (looked up by id, which needs no
 * tenant) and run the hand-off under {@link TenantContext#runAsOrganization},
 * so those services resolve a tenant exactly as they would for a logged-in
 * planner. Without this the hand-off threw "Tenant context not resolved" and,
 * back when it shared the lock's transaction, dragged the lock down with it.
 *
 * <p>{@code @Order(1)} runs this after the lock listener ({@code @Order(0)}), so
 * the lock is already committed when the hand-off checks for it.
 */
@Component
@RequiredArgsConstructor
public class ConceptCoordinationHandoverListener {

    private final ConceptCoordinationHandoverService handoverService;
    private final EventCollaborationPort eventPort;
    private final TenantContext tenantContext;

    /** Opens Coordination for the approved concept, scoped to the event's org. */
    @Order(1)
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onApprovalDecided(ApprovalDecidedEvent event) {
        if (event.subjectType() != ApprovalSubjectType.EVENT_PLAN
            || !"APPROVED".equals(event.decision())) {
            return;
        }
        // Look the event up by id (no tenant needed) purely to learn which
        // organization owns it; the hand-off itself then runs under that org.
        UUID organizationId = eventPort.findEventById(event.eventId())
            .map(Event::getOrganizationId)
            .orElse(null);
        if (organizationId == null) {
            return;
        }
        tenantContext.runAsOrganization(
            organizationId,
            () -> handoverService.handOffApprovedConcept(event.eventId()));
    }
}
