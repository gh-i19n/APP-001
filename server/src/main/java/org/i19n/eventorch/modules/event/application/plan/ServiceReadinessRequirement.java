package org.i19n.eventorch.modules.event.application.plan;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public class ServiceReadinessRequirement {

    private final ServiceReadinessRequirementType type;
    private final String label;
    private final String missingMessage;
    private final String action;
}
