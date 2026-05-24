package org.i19n.eventorch.modules.event.application.plan.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanReadinessRuleType;

@Getter
@RequiredArgsConstructor
public class PlanReadinessRule {

    private final PlanReadinessRuleType type;
    private final String label;
    private final String missingMessage;
    private final String action;
}
