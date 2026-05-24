package org.i19n.eventorch.modules.event.application.plan;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;

@Getter
@RequiredArgsConstructor
public class PlanDependencyTemplate {

    private final String upstreamKey;
    private final String downstreamKey;
    private final DependencyType dependencyType;
    private final boolean blocking;
    private final int lagDays;
    private final boolean critical;
    private final String reason;
}
