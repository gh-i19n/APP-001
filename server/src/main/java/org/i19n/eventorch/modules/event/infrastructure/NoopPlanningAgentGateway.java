package org.i19n.eventorch.modules.event.infrastructure;

import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.application.plan.port.PlanningAgentGateway;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@ConditionalOnProperty(
    name = "eventorch.plan-agent.ai.provider",
    havingValue = "deterministic",
    matchIfMissing = true
)
public class NoopPlanningAgentGateway implements PlanningAgentGateway {

    @Override
    public String providerName() {
        return "deterministic";
    }

    @Override
    public boolean available() {
        return false;
    }

    @Override
    public PlanAgentInterpretation interpret(PlanningAgentPrompt prompt) {
        return PlanAgentInterpretation.empty();
    }

    @Override
    public PlanningAgentInsight advise(PlanningAgentPrompt prompt) {
        return new PlanningAgentInsight(null, null, List.of(), List.of(), List.of());
    }
}
