package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * When a client grants a BUDGET approval, freeze the approval's snapshot as
 * the next immutable budget version and lock the budget. Runs after the
 * decision transaction commits (pattern: {@link BudgetSeedOnConfirmListener}).
 */
@Component
@RequiredArgsConstructor
public class BudgetLockOnApprovalListener {

    private final BudgetVersionService budgetVersionService;

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onApprovalDecided(ApprovalDecidedEvent event) {
        if (event.subjectType() == ApprovalSubjectType.BUDGET
            && "APPROVED".equals(event.decision())) {
            budgetVersionService.captureApprovedVersion(event.approvalId());
        }
    }
}
