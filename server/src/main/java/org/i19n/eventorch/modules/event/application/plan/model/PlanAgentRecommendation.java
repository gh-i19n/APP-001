package org.i19n.eventorch.modules.event.application.plan.model;

import java.math.BigDecimal;

public record PlanAgentRecommendation(
    String name,
    String reason,
    BigDecimal estimatedBudget,
    boolean required,
    String source
) {}
