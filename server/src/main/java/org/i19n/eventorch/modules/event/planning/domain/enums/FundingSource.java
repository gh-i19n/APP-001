package org.i19n.eventorch.modules.event.planning.domain.enums;

/**
 * Where a BUDGET_CHANGE draws its funds from. CONTINGENCY draws reduce the
 * remaining contingency and are validated against it on approval; the grand
 * total stays constant (allocation up, contingency down).
 */
public enum FundingSource {
    BUDGET,
    CONTINGENCY
}
