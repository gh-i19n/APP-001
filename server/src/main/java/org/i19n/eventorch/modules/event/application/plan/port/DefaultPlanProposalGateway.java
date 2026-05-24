package org.i19n.eventorch.modules.event.application.plan.port;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "eventorch.plan-agent.ai.provider", havingValue = "none", matchIfMissing = true)
@Slf4j
public class DefaultPlanProposalGateway implements PlanProposalGateway {

    @Override
    public String providerName() {
        return "default";
    }

    @Override
    public boolean available() {
        return true;
    }

    @Override
    public PlanProposal generateProposal(ProposalPrompt prompt) {
        log.warn("No AI plan proposal gateway configured. Using default empty proposal.");
        return new PlanProposal(
            prompt.rawBrief(),
            prompt.briefData(),
            java.util.List.of(),
            java.util.List.of(),
            java.util.List.of(),
            java.util.List.of("No AI proposal service configured — plan manually")
        );
    }
}
