package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Makes every package's commercial treatment explicit, including outcomes
 * that do not consume the planner-controlled cash budget.
 */
public enum PackageBudgetTreatment {
    TO_BE_ESTIMATED,
    CONTROLLED_BUDGET,
    CLIENT_DIRECT,
    SPONSORED,
    IN_KIND,
    INTERNAL_RESOURCE
}

