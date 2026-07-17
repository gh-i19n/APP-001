package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Lifecycle of a Concept-stage budget estimate: GENERATED once the AI (or
 * deterministic) engine has produced a draft, DRAFT while the planner is
 * editing it away from the generated figure, and APPROVED once the planner
 * accepts it — only APPROVED estimates flow into the Concept Approval package.
 */
public enum BudgetEstimateStatus {
    DRAFT, GENERATED, APPROVED
}
