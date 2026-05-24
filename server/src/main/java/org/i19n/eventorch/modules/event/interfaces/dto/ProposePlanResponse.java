package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.plan.PlanningBriefFormBuilder;
import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefForm;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedDependency;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedRisk;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedService;

import java.util.List;

public record ProposePlanResponse(
    BriefInterpretation briefData,
    PlanningBriefForm planningForm,
    List<ProposedService> services,
    List<ProposedDependency> dependencies,
    List<ProposedRisk> risks,
    List<String> missingFields
) {
    public static ProposePlanResponse from(PlanProposal proposal) {
        return new ProposePlanResponse(
            proposal.briefData(),
            PlanningBriefFormBuilder.from(proposal),
            proposal.services(),
            proposal.dependencies(),
            proposal.risks(),
            proposal.missingFields()
        );
    }
}
