package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When a client grants the EVENT_PLAN (concept) approval, lock the concept
 * baseline so its source-derived Understanding cannot be changed outside the
 * updated-brief and explicitly approved flagged-detail workflows.
 *
 * <p>This is intentionally the <em>only</em> thing this listener does. Locking
 * the baseline is the critical, must-persist consequence of client approval,
 * and {@link ConceptAmendmentService#lockOnApproval} depends on nothing but the
 * event's own id — it never touches the request's tenant. The much heavier
 * "open Coordination" hand-off lives in its own listener
 * ({@link ConceptCoordinationHandoverListener}) and its own transaction, so a
 * failure there can no longer roll back this lock. The two ran together before,
 * and a hand-off failure silently reverted the lock — leaving an approved but
 * unlocked concept the whole app misread as "reopened for amendment".
 *
 * <p>Runs after the decision transaction commits, in a new transaction
 * (pattern: {@link BudgetLockOnApprovalListener}). {@code @Order(0)} guarantees
 * it commits before the hand-off listener runs, so the hand-off observes the
 * lock rather than racing it.
 */
@Component
@RequiredArgsConstructor
public class ConceptLockOnApprovalListener {

    private final ConceptAmendmentService conceptAmendmentService;

    /** Locks the approved baseline. Ordered ahead of the Coordination hand-off. */
    @Order(0)
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onApprovalDecided(ApprovalDecidedEvent event) {
        if (event.subjectType() == ApprovalSubjectType.EVENT_PLAN
            && "APPROVED".equals(event.decision())) {
            conceptAmendmentService.lockOnApproval(event.eventId());
        }
    }
}
