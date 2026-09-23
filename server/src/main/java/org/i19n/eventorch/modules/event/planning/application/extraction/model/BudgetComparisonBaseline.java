package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import java.math.BigDecimal;

/**
 * The one Concept budget figure an estimate is compared with. It is a small
 * immutable input rather than a persistence entity so the estimate cannot
 * become coupled to a second operational budget model.
 */
public record BudgetComparisonBaseline(
    BigDecimal amount,
    String currency
) {}
