package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialBudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialGuardrailStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CoordinationPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/**
 * Creates the empty Coordination portfolio and its executable commercial
 * authority from the approved Concept guardrail. It deliberately creates no
 * delivery packages: approved scope informs the planner, while the planner
 * still decides how that scope is decomposed into accountable outcomes.
 */
@Service
@RequiredArgsConstructor
public class CoordinationInitializationService {

    private final CoordinationCommercialPort commercialPort;

    /**
     * Initializes both Coordination roots exactly once and returns the records
     * every package command should build upon.
     */
    @Transactional
    public InitializedCoordination initialize(Event event) {
        CommercialGuardrail guardrail = requireConfirmedGuardrail(event);
        CoordinationPlan plan = commercialPort.findPlanByEventId(event.getId())
            .orElseGet(() -> createPlan(event));
        CommercialBudget budget = commercialPort.findBudgetByEventId(event.getId())
            .orElseGet(() -> createBudget(event, guardrail));
        return new InitializedCoordination(plan, budget);
    }

    /** Creates the event's package portfolio without inventing any packages. */
    private CoordinationPlan createPlan(Event event) {
        CoordinationPlan plan = new CoordinationPlan();
        plan.setEventId(event.getId());
        plan.setStatus(CoordinationPlanStatus.IN_PLANNING);
        return commercialPort.savePlan(plan);
    }

    /** Carries the client-approved ceiling into Coordination as real authority. */
    private CommercialBudget createBudget(Event event, CommercialGuardrail guardrail) {
        CommercialBudget budget = new CommercialBudget();
        budget.setEventId(event.getId());
        budget.setCurrency(guardrail.getCurrency());
        budget.setAuthorisedAmount(guardrail.getCeilingAmount());
        budget.setContingencyAmount(BigDecimal.ZERO);
        budget.setStatus(CommercialBudgetStatus.DRAFT);
        return commercialPort.saveBudget(budget);
    }

    /** Refuses to initialize executable money without confirmed client authority. */
    private CommercialGuardrail requireConfirmedGuardrail(Event event) {
        return commercialPort.findGuardrailByEventId(event.getId())
            .filter(item -> item.getStatus() == CommercialGuardrailStatus.CONFIRMED)
            .orElseThrow(() -> new IllegalStateException(
                "Confirm the Concept commercial guardrail before entering Coordination."));
    }

    /** The two aggregate roots established by a successful handoff. */
    public record InitializedCoordination(
        CoordinationPlan plan,
        CommercialBudget budget
    ) {}
}
