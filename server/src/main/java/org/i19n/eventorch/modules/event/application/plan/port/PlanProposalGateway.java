package org.i19n.eventorch.modules.event.application.plan.port;

import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;

public interface PlanProposalGateway {

    String providerName();

    boolean available();

    PlanProposal generateProposal(ProposalPrompt prompt);

    record ProposalPrompt(
        String rawBrief,
        BriefInterpretation briefData
    ) {}
}
