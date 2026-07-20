package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.domain.event.UnderstandingConfirmedEvent;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * On Brief Understanding confirmation, seed the canonical {@link
 * org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget} from
 * the event's brief-derived planning fields. Budget flows one way while the
 * event is being understood (brief -> UOB -> event); confirming the
 * understanding hands ownership of the budget headline to the Coordination
 * budget, which is authoritative from that point on.
 */
@Component
@RequiredArgsConstructor
public class BudgetSeedOnConfirmListener {

    private final CorporateEventPlanRepository planRepository;
    private final BudgetService budgetService;

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onUnderstandingConfirmed(UnderstandingConfirmedEvent event) {
        planRepository.findById(event.planId())
                .map(CorporateEventPlan::getEventId)
                .ifPresent(budgetService::syncFromEventPlanningFields);
    }
}
