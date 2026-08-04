package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When a client grants the EVENT_PLAN (concept) approval, lock the concept
 * baseline so its Understanding of the Brief can no longer be edited in place.
 * Runs after the decision transaction commits (pattern:
 * {@link BudgetLockOnApprovalListener}).
 */
@Component
@RequiredArgsConstructor
public class ConceptLockOnApprovalListener {

    private final ConceptAmendmentService conceptAmendmentService;
    private final ConceptCoordinationHandoverService handoverService;

    /** Locks the approved baseline, closes Concept, and opens its Coordination workspace. */
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onApprovalDecided(ApprovalDecidedEvent event) {
        if (event.subjectType() == ApprovalSubjectType.EVENT_PLAN
            && "APPROVED".equals(event.decision())) {
            conceptAmendmentService.lockOnApproval(event.eventId());
            handoverService.handOffApprovedConcept(event.eventId());
        }
    }
}
