package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.domain.event.UnderstandingConfirmedEvent;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * On Brief Understanding confirmation, seed the canonical {@link
 * org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget} from
 * the event's brief-derived planning fields. Budget flows one way while the
 * event is being understood (brief -> UOB -> event); confirming the
 * understanding hands ownership of the budget headline to the Coordination
 * budget, which is authoritative from that point on.
 *
 * <p><strong>Tenant.</strong> A client can confirm the Brief Understanding
 * through a tokenised review link, so the triggering request carries no
 * organization. {@link BudgetService#syncFromEventPlanningFields} is
 * organization-scoped, so — exactly like the concept hand-off — we resolve the
 * organization from the event (looked up by id, no tenant needed) and run the
 * seed under {@link TenantContext#runAsOrganization}. Without this the listener
 * threw "Tenant context not resolved" on every client-driven confirmation.
 */
@Component
@RequiredArgsConstructor
public class BudgetSeedOnConfirmListener {

    private final CorporateEventPlanRepository planRepository;
    private final BudgetService budgetService;
    private final EventCollaborationPort eventPort;
    private final TenantContext tenantContext;

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onUnderstandingConfirmed(UnderstandingConfirmedEvent event) {
        planRepository.findById(event.planId())
                .map(CorporateEventPlan::getEventId)
                .ifPresent(this::seedBudgetAsEventOrganization);
    }

    /** Seeds the budget under the event's own organization (see class note). */
    private void seedBudgetAsEventOrganization(UUID eventId) {
        eventPort.findEventById(eventId).ifPresent(event ->
            tenantContext.runAsOrganization(
                event.getOrganizationId(),
                () -> budgetService.syncFromEventPlanningFields(eventId)));
    }
}
